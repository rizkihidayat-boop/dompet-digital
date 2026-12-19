-- =====================================================================
-- 05-security-hardening.sql
-- Tanggal: 2026-12-19
--
-- Mencatat perubahan database setelah migrasi 02, 03, 04:
--   1. Privilege tabel: anon dicabut total; authenticated kehilangan
--      TRUNCATE, REFERENCES, TRIGGER (SELECT/INSERT/UPDATE/DELETE tetap).
--   2. cek_checkpoint(): tidak lagi membocorkan id/saldo dompet rahasia
--      saat PIN tertutup.
--   3. ubah_pin() dan reset_pin(): sesi rahasia (rahasia_sampai) ikut
--      ditutup saat PIN diganti/di-reset.
--   4. View saldo_dompet: security_invoker = true. Aman karena saldo
--      sekarang dihitung hitung_saldo() (SECURITY DEFINER, migrasi 03),
--      jadi RLS tabel transaksi tidak memengaruhi angka saldo. Alasan
--      security_invoker = false di migrasi 02 sudah tidak berlaku.
--
-- Aman dijalankan ulang (semua perintah idempoten).
--
-- PERINGATAN: jangan jalankan ulang 02 / 03 secara utuh sesudah file ini.
--   - 02 dan 03 membuat ulang view saldo_dompet dengan security_invoker = false.
--   - 03 membuat ulang cek_checkpoint() versi lama, 02 membuat ulang
--     ubah_pin() / reset_pin() versi lama.
--   Kalau terlanjur, jalankan file ini lagi.
-- =====================================================================
BEGIN;

-- ---------------------------------------------------------------------
-- 1. Privilege tabel
--    JANGAN cabut SELECT/INSERT/UPDATE/DELETE authenticated dari dompet,
--    kategori, transaksi: aplikasi membutuhkannya.
-- ---------------------------------------------------------------------
REVOKE ALL PRIVILEGES ON TABLE public.dompet, public.kategori, public.transaksi FROM anon;

REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE public.dompet, public.kategori, public.transaksi FROM authenticated;

-- ---------------------------------------------------------------------
-- 2. cek_checkpoint(): hanya dompet milik sendiri; dompet rahasia hanya
--    saat PIN terbuka. Saat PIN tertutup, barisnya tidak dikembalikan
--    sama sekali (bukan cuma namanya yang disembunyikan).
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cek_checkpoint()
RETURNS TABLE (dompet_id uuid, nama text, saldo_checkpoint bigint, saldo_penuh bigint, cocok boolean)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT d.id,
         d.nama,
         public._saldo_cepat(d.id),
         public._saldo_penuh(d.id),
         public._saldo_cepat(d.id) = public._saldo_penuh(d.id)
  FROM public.dompet d
  WHERE d.user_id = auth.uid()
    AND (NOT d.rahasia OR public.rahasia_terbuka())
  ORDER BY d.dibuat_pada
$$;

REVOKE ALL ON FUNCTION public.cek_checkpoint() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cek_checkpoint() TO authenticated;

-- ---------------------------------------------------------------------
-- 3. ubah_pin() dan reset_pin(): tambahan rahasia_sampai = NULL
--    (sesi rahasia yang sedang terbuka langsung ditutup di database).
--    Nama dan parameter fungsi tidak berubah, jadi GRANT/REVOKE lama
--    tetap berlaku.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ubah_pin(p_pin_lama text, p_pin_baru text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE v_uid uuid := auth.uid(); v_hash text; v_tolak jsonb;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Belum login'; END IF;
  IF p_pin_baru IS NULL OR p_pin_baru !~ '^[0-9]{4,6}$' THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'format');
  END IF;
  SELECT pin_hash INTO v_hash FROM public.profil WHERE user_id = v_uid FOR UPDATE;
  IF v_hash IS NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', 'belum_ada_pin'); END IF;

  v_tolak := public._cek_kunci(v_uid);
  IF v_tolak IS NOT NULL THEN RETURN v_tolak; END IF;

  IF crypt(COALESCE(p_pin_lama, ''), v_hash) <> v_hash THEN
    RETURN public._catat_gagal(v_uid);
  END IF;
  UPDATE public.profil
     SET pin_hash = crypt(p_pin_baru, gen_salt('bf')), pin_gagal = 0, pin_kunci_sampai = NULL,
         rahasia_sampai = NULL
   WHERE user_id = v_uid;
  RETURN jsonb_build_object('ok', true);
END $$;

CREATE OR REPLACE FUNCTION public.reset_pin(p_password text, p_pin_baru text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions, auth, pg_temp
AS $$
DECLARE v_uid uuid := auth.uid(); v_pw text; v_tolak jsonb; v_ada uuid;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Belum login'; END IF;
  IF p_pin_baru IS NULL OR p_pin_baru !~ '^[0-9]{4,6}$' THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'format');
  END IF;
  SELECT user_id INTO v_ada FROM public.profil WHERE user_id = v_uid FOR UPDATE;
  IF v_ada IS NULL THEN RAISE EXCEPTION 'Profil tidak ditemukan'; END IF;

  v_tolak := public._cek_kunci(v_uid);
  IF v_tolak IS NOT NULL THEN RETURN v_tolak; END IF;

  SELECT encrypted_password INTO v_pw FROM auth.users WHERE id = v_uid;
  IF v_pw IS NULL OR v_pw = '' OR crypt(COALESCE(p_password, ''), v_pw) <> v_pw THEN
    RETURN public._catat_gagal(v_uid);
  END IF;

  UPDATE public.profil
     SET pin_hash = crypt(p_pin_baru, gen_salt('bf')), pin_gagal = 0, pin_kunci_sampai = NULL,
         rahasia_sampai = NULL
   WHERE user_id = v_uid;
  RETURN jsonb_build_object('ok', true);
END $$;

-- ---------------------------------------------------------------------
-- 4. View saldo_dompet: jalan dengan hak PEMANGGIL, jadi RLS tabel dompet
--    ikut berlaku sebagai lapisan cadangan di atas filter auth.uid() dan
--    rahasia_terbuka() yang sudah ada di dalam view.
--    GRANT SELECT ke authenticated yang lama tetap berlaku.
-- ---------------------------------------------------------------------
ALTER VIEW public.saldo_dompet SET (security_invoker = true);

NOTIFY pgrst, 'reload schema';
COMMIT;

-- =====================================================================
-- Belum selesai (lihat rangkuman 19 Des 2026):
--   - Tes cek_checkpoint() lewat sesi aplikasi, PIN tertutup dan terbuka.
--   - Tinjau isi _cek_kunci() dan _catat_gagal() (pembatasan percobaan PIN).
--   - Audit fungsi dashboard (dash_*) agar tidak membocorkan dompet rahasia.
--   - Audit RPC lain yang dipanggil frontend.
-- =====================================================================
