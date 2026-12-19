-- =====================================================================
-- 02. PIN + DOMPET RAHASIA (diblokir di level database)
-- Jalankan SEKALI di Supabase > SQL Editor (satu paste, klik Run).
-- Ekspor dulu isi tabel profil, dompet, transaksi jadi CSV sebelum menjalankan.
-- =====================================================================
-- Cara kerja:
--  * PIN disimpan sebagai hash (bcrypt) di kolom profil.pin_hash, TIDAK pernah dikirim ke aplikasi.
--  * buka_rahasia(pin) yang benar => profil.rahasia_sampai = sekarang + 5 menit.
--  * RLS di dompet & transaksi: baris yang menyangkut dompet rahasia HANYA terlihat
--    selama rahasia_sampai masih di masa depan. Di luar itu, database menolak, bukan cuma aplikasi.
--  * 5x PIN salah => terkunci 15 menit.
--  * Lupa PIN => reset_pin(password_login, pin_baru).
-- Tidak ada tabel baru: semuanya ditaruh sebagai kolom di profil.
-- =====================================================================

BEGIN;

-- Tanggal "hari ini" menurut Asia/Jakarta (dipakai juga oleh checkpoint & dashboard)
CREATE OR REPLACE FUNCTION public.hari_ini()
RETURNS date LANGUAGE sql STABLE
AS $$ SELECT (now() AT TIME ZONE 'Asia/Jakarta')::date $$;

-- ---------------------------------------------------------------------
-- 1. Kolom baru di profil + kunci akses kolom
-- ---------------------------------------------------------------------
ALTER TABLE public.profil
  ADD COLUMN IF NOT EXISTS pin_gagal        integer     NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pin_kunci_sampai timestamptz,
  ADD COLUMN IF NOT EXISTS rahasia_sampai   timestamptz;

-- User TIDAK boleh membaca pin_hash atau menulis rahasia_sampai langsung.
-- Hanya kolom nama yang boleh diubah, hanya user_id dan nama yang boleh dibaca.
REVOKE ALL ON public.profil FROM anon, authenticated;
GRANT SELECT (user_id, nama) ON public.profil TO authenticated;
GRANT UPDATE (nama)          ON public.profil TO authenticated;

-- ---------------------------------------------------------------------
-- 2. Fungsi bantu (dipakai RLS). SECURITY DEFINER supaya bisa membaca profil.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rahasia_terbuka()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profil
    WHERE user_id = auth.uid() AND rahasia_sampai > now()
  )
$$;

-- Boleh tidaknya user ini memakai dompet tsb: miliknya, dan (kalau rahasia) PIN sedang terbuka.
CREATE OR REPLACE FUNCTION public.dompet_boleh(p_id uuid, p_harus_aktif boolean DEFAULT false)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.dompet d
    WHERE d.id = p_id
      AND d.user_id = auth.uid()
      AND (NOT d.rahasia OR public.rahasia_terbuka())
      AND (NOT p_harus_aktif OR d.dihapus_pada IS NULL)
  )
$$;

-- ---------------------------------------------------------------------
-- 3. Fungsi PIN. Mengembalikan jsonb (bukan error) supaya hitungan salah-PIN tersimpan.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.status_pin()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT jsonb_build_object(
    'ada_pin',         (p.pin_hash IS NOT NULL),
    'terbuka',         COALESCE(p.rahasia_sampai > now(), false),
    'terkunci_sampai', CASE WHEN p.pin_kunci_sampai > now() THEN p.pin_kunci_sampai END
  )
  FROM public.profil p WHERE p.user_id = auth.uid()
$$;

-- INTERNAL: catat satu kegagalan (PIN atau password salah); kunci 15 menit setelah 5 kali.
CREATE OR REPLACE FUNCTION public._catat_gagal(p_uid uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE v_gagal integer; v_kunci timestamptz;
BEGIN
  UPDATE public.profil
     SET pin_gagal = pin_gagal + 1
   WHERE user_id = p_uid
  RETURNING pin_gagal INTO v_gagal;

  IF v_gagal >= 5 THEN
    v_kunci := now() + interval '15 minutes';
    UPDATE public.profil SET pin_gagal = 0, pin_kunci_sampai = v_kunci WHERE user_id = p_uid;
    RETURN jsonb_build_object('ok', false, 'alasan', 'terkunci', 'terkunci_sampai', v_kunci);
  END IF;
  RETURN jsonb_build_object('ok', false, 'alasan', 'salah', 'sisa_percobaan', 5 - v_gagal);
END $$;

-- INTERNAL: kalau akun sedang terkunci, kembalikan jsonb penolakan; kalau tidak, NULL.
CREATE OR REPLACE FUNCTION public._cek_kunci(p_uid uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT jsonb_build_object('ok', false, 'alasan', 'terkunci', 'terkunci_sampai', pin_kunci_sampai)
  FROM public.profil WHERE user_id = p_uid AND pin_kunci_sampai > now()
$$;

CREATE OR REPLACE FUNCTION public.buat_pin(p_pin text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE v_uid uuid := auth.uid(); v_ada boolean;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Belum login'; END IF;
  IF p_pin IS NULL OR p_pin !~ '^[0-9]{4,6}$' THEN
    RETURN jsonb_build_object('ok', false, 'alasan', 'format');
  END IF;
  SELECT (pin_hash IS NOT NULL) INTO v_ada FROM public.profil WHERE user_id = v_uid FOR UPDATE;
  IF v_ada IS NULL THEN RAISE EXCEPTION 'Profil tidak ditemukan'; END IF;
  IF v_ada THEN RETURN jsonb_build_object('ok', false, 'alasan', 'sudah_ada'); END IF;

  UPDATE public.profil
     SET pin_hash = crypt(p_pin, gen_salt('bf')),
         pin_gagal = 0, pin_kunci_sampai = NULL,
         rahasia_sampai = now() + interval '5 minutes'
   WHERE user_id = v_uid;
  RETURN jsonb_build_object('ok', true);
END $$;

CREATE OR REPLACE FUNCTION public.buka_rahasia(p_pin text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE v_uid uuid := auth.uid(); v_hash text; v_tolak jsonb;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Belum login'; END IF;
  SELECT pin_hash INTO v_hash FROM public.profil WHERE user_id = v_uid FOR UPDATE;
  IF v_hash IS NULL THEN RETURN jsonb_build_object('ok', false, 'alasan', 'belum_ada_pin'); END IF;

  v_tolak := public._cek_kunci(v_uid);
  IF v_tolak IS NOT NULL THEN RETURN v_tolak; END IF;

  IF crypt(COALESCE(p_pin, ''), v_hash) = v_hash THEN
    UPDATE public.profil
       SET pin_gagal = 0, pin_kunci_sampai = NULL,
           rahasia_sampai = now() + interval '5 minutes'
     WHERE user_id = v_uid;
    RETURN jsonb_build_object('ok', true);
  END IF;
  RETURN public._catat_gagal(v_uid);
END $$;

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
     SET pin_hash = crypt(p_pin_baru, gen_salt('bf')), pin_gagal = 0, pin_kunci_sampai = NULL
   WHERE user_id = v_uid;
  RETURN jsonb_build_object('ok', true);
END $$;

-- Lupa PIN: masukkan ulang password login. Password salah juga dihitung (batas 5x lalu terkunci 15 menit).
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
     SET pin_hash = crypt(p_pin_baru, gen_salt('bf')), pin_gagal = 0, pin_kunci_sampai = NULL
   WHERE user_id = v_uid;
  RETURN jsonb_build_object('ok', true);
END $$;

CREATE OR REPLACE FUNCTION public.kunci_rahasia()
RETURNS void LANGUAGE sql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$ UPDATE public.profil SET rahasia_sampai = NULL WHERE user_id = auth.uid() $$;

-- Dipanggil aplikasi saat user masih aktif di menu rahasia: menambah 5 menit, HANYA kalau masih terbuka.
CREATE OR REPLACE FUNCTION public.perpanjang_rahasia()
RETURNS boolean LANGUAGE sql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH u AS (
    UPDATE public.profil SET rahasia_sampai = now() + interval '5 minutes'
     WHERE user_id = auth.uid() AND rahasia_sampai > now()
    RETURNING 1)
  SELECT EXISTS (SELECT 1 FROM u)
$$;

-- Hak eksekusi: default Supabase memberi EXECUTE ke anon/authenticated, jadi dicabut eksplisit.
REVOKE ALL ON FUNCTION public._catat_gagal(uuid), public._cek_kunci(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION
  public.rahasia_terbuka(), public.dompet_boleh(uuid, boolean), public.status_pin(),
  public.buat_pin(text), public.buka_rahasia(text), public.ubah_pin(text, text),
  public.reset_pin(text, text), public.kunci_rahasia(), public.perpanjang_rahasia()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.rahasia_terbuka(), public.dompet_boleh(uuid, boolean), public.status_pin(),
  public.buat_pin(text), public.buka_rahasia(text), public.ubah_pin(text, text),
  public.reset_pin(text, text), public.kunci_rahasia(), public.perpanjang_rahasia()
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.hari_ini() TO authenticated;

-- ---------------------------------------------------------------------
-- 4. RLS baru untuk dompet dan transaksi
--    Semua policy lama dibuang dulu (policy RLS bersifat "atau": satu policy lama yang
--    longgar akan membobol aturan baru), lalu dibuat ulang.
-- ---------------------------------------------------------------------
DO $$
DECLARE p record;
BEGIN
  FOR p IN SELECT policyname, tablename FROM pg_policies
           WHERE schemaname = 'public' AND tablename IN ('dompet', 'transaksi')
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, p.tablename);
  END LOOP;
END $$;

-- dompet: baris rahasia tidak terlihat/tersentuh kecuali PIN sedang terbuka
CREATE POLICY dompet_select ON public.dompet FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) AND (NOT rahasia OR public.rahasia_terbuka()));
CREATE POLICY dompet_insert ON public.dompet FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY dompet_update ON public.dompet FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()) AND (NOT rahasia OR public.rahasia_terbuka()))
  WITH CHECK (user_id = (SELECT auth.uid()));

-- transaksi: baris yang menyangkut dompet rahasia ikut tersembunyi saat PIN tertutup
CREATE POLICY transaksi_select ON public.transaksi FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid())
    AND (dari_dompet IS NULL OR public.dompet_boleh(dari_dompet))
    AND (ke_dompet   IS NULL OR public.dompet_boleh(ke_dompet)));
CREATE POLICY transaksi_insert ON public.transaksi FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid())
    AND (dari_dompet IS NULL OR public.dompet_boleh(dari_dompet, true))
    AND (ke_dompet   IS NULL OR public.dompet_boleh(ke_dompet, true)));
CREATE POLICY transaksi_update ON public.transaksi FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid())
    AND (dari_dompet IS NULL OR public.dompet_boleh(dari_dompet))
    AND (ke_dompet   IS NULL OR public.dompet_boleh(ke_dompet)))
  WITH CHECK (user_id = (SELECT auth.uid())
    AND (dari_dompet IS NULL OR public.dompet_boleh(dari_dompet, true))
    AND (ke_dompet   IS NULL OR public.dompet_boleh(ke_dompet, true)));
CREATE POLICY transaksi_delete ON public.transaksi FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid())
    AND (dari_dompet IS NULL OR public.dompet_boleh(dari_dompet))
    AND (ke_dompet   IS NULL OR public.dompet_boleh(ke_dompet)));

-- ---------------------------------------------------------------------
-- 5. View saldo_dompet dibuat ulang
--    Kenapa tidak lagi security_invoker: transfer BNI -> dompet rahasia harus tetap
--    mengurangi saldo BNI walau PIN tertutup. Kalau view ikut RLS transaksi, baris
--    transfer itu tersembunyi dan saldo BNI jadi salah. Jadi view menyaring SENDIRI:
--      - cuma dompet milik user yang login (auth.uid())
--      - dompet rahasia cuma muncul kalau PIN terbuka
--    Subquery transaksi WAJIB ikut difilter user_id (view ini melewati RLS).
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW public.saldo_dompet WITH (security_invoker = false) AS
SELECT
  d.id, d.nama, d.kepemilikan, d.rahasia, d.saldo_awal, d.dihapus_pada, d.dibuat_pada,
  (d.saldo_awal + COALESCE(p.perubahan, 0))::bigint AS saldo
FROM public.dompet d
LEFT JOIN (
  SELECT dompet_id, SUM(delta) AS perubahan FROM (
    SELECT t.ke_dompet AS dompet_id, t.jumlah AS delta
      FROM public.transaksi t WHERE t.user_id = auth.uid() AND t.ke_dompet IS NOT NULL
    UNION ALL
    SELECT t.dari_dompet, -(t.jumlah + t.biaya)
      FROM public.transaksi t WHERE t.user_id = auth.uid() AND t.dari_dompet IS NOT NULL
  ) gerak GROUP BY dompet_id
) p ON p.dompet_id = d.id
WHERE d.user_id = auth.uid()
  AND (NOT d.rahasia OR public.rahasia_terbuka());

REVOKE ALL ON public.saldo_dompet FROM PUBLIC, anon;
GRANT SELECT ON public.saldo_dompet TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
