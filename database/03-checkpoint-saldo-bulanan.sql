-- =====================================================================
-- 03. CHECKPOINT SALDO BULANAN (tabel saldo_bulanan) + QUERY PENGECEK
-- Jalankan SESUDAH 02. Satu paste, klik Run.
-- =====================================================================
-- Ide (sesuai konsep bagian 7):
--   saldo sekarang = saldo_akhir bulan lalu (checkpoint) + transaksi sejak awal bulan ini.
--   Jadi database tidak perlu menjumlah seluruh riwayat setiap kali saldo dibaca.
-- Checkpoint HANYA untuk bulan yang sudah lewat (bulan berjalan tidak pernah di-checkpoint).
-- Checkpoint ada di TABEL TERPISAH (saldo_bulanan), bukan transaksi, jadi tidak bisa
-- terbaca sebagai pemasukan/pengeluaran.
-- Trigger menghitung ulang otomatis kalau ada transaksi di bulan lampau yang
-- ditambah/diubah/dihapus. Query pengecek: cek_checkpoint() (juga ada tombolnya di aplikasi).
-- =====================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.saldo_bulanan (
  user_id     uuid   NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  dompet_id   uuid   NOT NULL REFERENCES public.dompet(id) ON DELETE CASCADE,
  bulan       date   NOT NULL CHECK (bulan = date_trunc('month', bulan)::date),  -- tanggal 1 bulan tsb
  saldo_akhir bigint NOT NULL,                                                   -- saldo di akhir bulan itu
  PRIMARY KEY (dompet_id, bulan)
);
-- Cuma disentuh fungsi di bawah (SECURITY DEFINER). User biasa tidak punya akses langsung.
ALTER TABLE public.saldo_bulanan ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.saldo_bulanan FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------
-- Pergerakan uang satu dompet: +jumlah kalau masuk, -(jumlah + biaya) kalau keluar
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._gerak(p_dompet uuid)
RETURNS TABLE (tanggal date, delta bigint) LANGUAGE sql STABLE
AS $$
  SELECT t.tanggal, t.jumlah::bigint FROM public.transaksi t WHERE t.ke_dompet = p_dompet
  UNION ALL
  SELECT t.tanggal, -(t.jumlah + t.biaya)::bigint FROM public.transaksi t WHERE t.dari_dompet = p_dompet
$$;

-- Saldo versi CHECKPOINT (cepat): checkpoint terakhir sebelum bulan ini + transaksi sesudahnya
CREATE OR REPLACE FUNCTION public._saldo_cepat(p_dompet uuid)
RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT (
    COALESCE(c.saldo_akhir, d.saldo_awal)
    + COALESCE((
        SELECT SUM(g.delta) FROM public._gerak(d.id) g
        WHERE g.tanggal >= COALESCE((c.bulan + interval '1 month')::date, '-infinity'::date)
      ), 0)
  )::bigint
  FROM public.dompet d
  LEFT JOIN LATERAL (
    SELECT s.bulan, s.saldo_akhir FROM public.saldo_bulanan s
    WHERE s.dompet_id = d.id AND s.bulan < date_trunc('month', public.hari_ini())::date
    ORDER BY s.bulan DESC LIMIT 1
  ) c ON true
  WHERE d.id = p_dompet
$$;

-- Versi yang boleh dipanggil lewat view: hanya dompet milik sendiri, dan dompet rahasia hanya saat PIN terbuka.
-- (Fungsi di dalam view dicek hak aksesnya atas nama PEMAKAI view, jadi fungsi ini harus
--  di-GRANT ke authenticated. Pengecekan kepemilikan di sini mencegah orang menebak id dompet.)
CREATE OR REPLACE FUNCTION public.hitung_saldo(p_dompet uuid)
RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT public._saldo_cepat(d.id) FROM public.dompet d
  WHERE d.id = p_dompet AND d.user_id = auth.uid()
    AND (NOT d.rahasia OR public.rahasia_terbuka())
$$;

-- Saldo versi PENUH (lambat tapi pasti benar): saldo_awal + SELURUH transaksi
CREATE OR REPLACE FUNCTION public._saldo_penuh(p_dompet uuid)
RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT (d.saldo_awal + COALESCE((SELECT SUM(g.delta) FROM public._gerak(d.id) g), 0))::bigint
  FROM public.dompet d WHERE d.id = p_dompet
$$;

-- ---------------------------------------------------------------------
-- Susun ulang checkpoint satu dompet mulai bulan p_dari sampai bulan lalu
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._susun_checkpoint(p_dompet uuid, p_dari date)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_batas  date := date_trunc('month', public.hari_ini())::date;  -- tanggal 1 bulan ini
  v_mulai  date := date_trunc('month', p_dari)::date;
  v_user   uuid;
  v_awal   bigint;
  v_saldo  bigint;
BEGIN
  SELECT user_id, saldo_awal INTO v_user, v_awal FROM public.dompet WHERE id = p_dompet;
  IF NOT FOUND OR v_mulai >= v_batas THEN RETURN; END IF;

  DELETE FROM public.saldo_bulanan WHERE dompet_id = p_dompet AND bulan >= v_mulai;

  -- titik awal: checkpoint bulan sebelumnya; kalau tidak ada, hitung dari seluruh transaksi sebelum v_mulai
  SELECT saldo_akhir INTO v_saldo FROM public.saldo_bulanan
   WHERE dompet_id = p_dompet AND bulan = (v_mulai - interval '1 month')::date;
  IF NOT FOUND THEN
    v_saldo := v_awal + COALESCE((SELECT SUM(g.delta) FROM public._gerak(p_dompet) g WHERE g.tanggal < v_mulai), 0);
  END IF;

  INSERT INTO public.saldo_bulanan (user_id, dompet_id, bulan, saldo_akhir)
  SELECT v_user, p_dompet, m.bulan,
         v_saldo + SUM(COALESCE(g.delta, 0)) OVER (ORDER BY m.bulan)
  FROM (SELECT x::date AS bulan
        FROM generate_series(v_mulai, (v_batas - interval '1 month')::date, interval '1 month') x) m
  LEFT JOIN (
    SELECT date_trunc('month', tanggal)::date AS bulan, SUM(delta) AS delta
    FROM public._gerak(p_dompet)
    WHERE tanggal >= v_mulai AND tanggal < v_batas
    GROUP BY 1
  ) g ON g.bulan = m.bulan;
END $$;

-- Lengkapi checkpoint yang tertinggal (mis. bulan baru saja berganti)
CREATE OR REPLACE FUNCTION public._segarkan_dompet(p_dompet uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_batas date := date_trunc('month', public.hari_ini())::date;
  v_mulai date;
BEGIN
  SELECT (MAX(bulan) + interval '1 month')::date INTO v_mulai
    FROM public.saldo_bulanan WHERE dompet_id = p_dompet;
  IF v_mulai IS NULL THEN
    SELECT date_trunc('month', MIN(g.tanggal))::date INTO v_mulai FROM public._gerak(p_dompet) g;
  END IF;
  IF v_mulai IS NOT NULL AND v_mulai < v_batas THEN
    PERFORM public._susun_checkpoint(p_dompet, v_mulai);
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- Trigger: transaksi di bulan lampau berubah => checkpoint bulan itu dst. dihitung ulang
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._trg_transaksi_checkpoint()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_batas date := date_trunc('month', public.hari_ini())::date;
  v_dari  date;
  v_ids   uuid[] := '{}';
  w       uuid;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    v_ids  := v_ids || ARRAY[OLD.dari_dompet, OLD.ke_dompet];
    v_dari := OLD.tanggal;
  END IF;
  IF TG_OP <> 'DELETE' THEN
    v_ids  := v_ids || ARRAY[NEW.dari_dompet, NEW.ke_dompet];
    v_dari := LEAST(COALESCE(v_dari, NEW.tanggal), NEW.tanggal);
  END IF;

  v_dari := date_trunc('month', v_dari)::date;
  IF v_dari >= v_batas THEN RETURN NULL; END IF;   -- bulan berjalan tidak di-checkpoint

  FOR w IN SELECT DISTINCT i FROM unnest(v_ids) i WHERE i IS NOT NULL LOOP
    PERFORM public._susun_checkpoint(w, v_dari);
  END LOOP;
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS trg_transaksi_checkpoint ON public.transaksi;
CREATE TRIGGER trg_transaksi_checkpoint
AFTER INSERT OR UPDATE OR DELETE ON public.transaksi
FOR EACH ROW EXECUTE FUNCTION public._trg_transaksi_checkpoint();

-- saldo_awal diubah => semua checkpoint dompet itu dibuang lalu disusun ulang
CREATE OR REPLACE FUNCTION public._trg_dompet_checkpoint()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  DELETE FROM public.saldo_bulanan WHERE dompet_id = NEW.id;
  PERFORM public._segarkan_dompet(NEW.id);
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS trg_dompet_checkpoint ON public.dompet;
CREATE TRIGGER trg_dompet_checkpoint
AFTER UPDATE OF saldo_awal ON public.dompet
FOR EACH ROW WHEN (OLD.saldo_awal IS DISTINCT FROM NEW.saldo_awal)
EXECUTE FUNCTION public._trg_dompet_checkpoint();

-- ---------------------------------------------------------------------
-- Fungsi untuk aplikasi
-- ---------------------------------------------------------------------
-- Dipanggil aplikasi saat halaman Dompet dibuka: melengkapi checkpoint bulan yang baru lewat.
CREATE OR REPLACE FUNCTION public.segarkan_checkpoint()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE w uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Belum login'; END IF;
  FOR w IN SELECT id FROM public.dompet WHERE user_id = auth.uid() LOOP
    PERFORM public._segarkan_dompet(w);
  END LOOP;
END $$;

-- QUERY PENGECEK: bandingkan saldo checkpoint vs hitung ulang penuh. cocok = false => ada bug.
CREATE OR REPLACE FUNCTION public.cek_checkpoint()
RETURNS TABLE (dompet_id uuid, nama text, saldo_checkpoint bigint, saldo_penuh bigint, cocok boolean)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT d.id,
         CASE WHEN NOT d.rahasia OR public.rahasia_terbuka() THEN d.nama END,
         public._saldo_cepat(d.id),
         public._saldo_penuh(d.id),
         public._saldo_cepat(d.id) = public._saldo_penuh(d.id)
  FROM public.dompet d
  WHERE d.user_id = auth.uid()
  ORDER BY d.dibuat_pada
$$;

REVOKE ALL ON FUNCTION
  public._gerak(uuid), public._saldo_cepat(uuid), public._saldo_penuh(uuid),
  public._susun_checkpoint(uuid, date), public._segarkan_dompet(uuid),
  public._trg_transaksi_checkpoint(), public._trg_dompet_checkpoint()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.segarkan_checkpoint(), public.cek_checkpoint() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.hitung_saldo(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.segarkan_checkpoint(), public.cek_checkpoint(), public.hitung_saldo(uuid) TO authenticated;

-- ---------------------------------------------------------------------
-- View saldo_dompet sekarang memakai saldo checkpoint
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW public.saldo_dompet WITH (security_invoker = false) AS
SELECT d.id, d.nama, d.kepemilikan, d.rahasia, d.saldo_awal, d.dihapus_pada, d.dibuat_pada,
       public.hitung_saldo(d.id) AS saldo
FROM public.dompet d
WHERE d.user_id = auth.uid()
  AND (NOT d.rahasia OR public.rahasia_terbuka());

REVOKE ALL ON public.saldo_dompet FROM PUBLIC, anon;
GRANT SELECT ON public.saldo_dompet TO authenticated;

-- Isi checkpoint untuk data yang sudah ada
DO $$ DECLARE w uuid; BEGIN FOR w IN SELECT id FROM public.dompet LOOP PERFORM public._segarkan_dompet(w); END LOOP; END $$;

NOTIFY pgrst, 'reload schema';
COMMIT;
