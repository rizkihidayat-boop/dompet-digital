-- =====================================================================
-- 04. FUNGSI DASHBOARD (semua penjumlahan dikerjakan di database)
-- Jalankan SESUDAH 02 dan 03. Satu paste, klik Run.
-- =====================================================================
-- Aturan (konsep bagian 4 dan 5):
--  * p_dompet KOSONG  => dashboard keseluruhan: hanya dompet pribadi dan tidak rahasia.
--                        Dompet yang sudah dihapus tetap ikut (riwayat tidak boleh hilang).
--  * p_dompet DIISI   => dashboard satu dompet. Dompet rahasia hanya bisa kalau PIN terbuka.
--  * Transfer TIDAK dihitung sebagai pemasukan/pengeluaran. Di dashboard satu dompet,
--    transfer ditampilkan terpisah (transfer_masuk, transfer_keluar).
--  * Biaya admin transfer dikembalikan di kolom TERPISAH (biaya_admin). Aplikasi yang
--    memutuskan apakah dijumlahkan ke pengeluaran (lihat HITUNG_BIAYA_ADMIN di lib/dashboard.js).
--  * p_sampai dan tanggal selalu INKLUSIF.
-- =====================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public._dompet_dashboard(p_dompet uuid)
RETURNS TABLE (id uuid) LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT d.id FROM public.dompet d
   WHERE p_dompet IS NULL AND d.user_id = auth.uid()
     AND d.kepemilikan = 'pribadi' AND NOT d.rahasia
  UNION ALL
  SELECT d.id FROM public.dompet d
   WHERE p_dompet IS NOT NULL AND d.id = p_dompet AND d.user_id = auth.uid()
     AND (NOT d.rahasia OR public.rahasia_terbuka())
$$;

CREATE OR REPLACE FUNCTION public.dash_ringkasan(p_dari date, p_sampai date, p_dompet uuid DEFAULT NULL)
RETURNS TABLE (pemasukan bigint, pengeluaran bigint, biaya_admin bigint, transfer_masuk bigint, transfer_keluar bigint)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH w AS (SELECT id FROM public._dompet_dashboard(p_dompet)),
  t AS (
    SELECT * FROM public.transaksi
     WHERE user_id = auth.uid() AND tanggal BETWEEN p_dari AND p_sampai
  )
  SELECT
    COALESCE(SUM(jumlah) FILTER (WHERE jenis = 'pemasukan'   AND ke_dompet   IN (SELECT id FROM w)), 0)::bigint,
    COALESCE(SUM(jumlah) FILTER (WHERE jenis = 'pengeluaran' AND dari_dompet IN (SELECT id FROM w)), 0)::bigint,
    COALESCE(SUM(biaya)  FILTER (WHERE jenis = 'transfer'    AND dari_dompet IN (SELECT id FROM w)), 0)::bigint,
    CASE WHEN p_dompet IS NULL THEN 0
         ELSE COALESCE(SUM(jumlah) FILTER (WHERE jenis = 'transfer' AND ke_dompet   IN (SELECT id FROM w)), 0)::bigint END,
    CASE WHEN p_dompet IS NULL THEN 0
         ELSE COALESCE(SUM(jumlah) FILTER (WHERE jenis = 'transfer' AND dari_dompet IN (SELECT id FROM w)), 0)::bigint END
  FROM t
$$;

CREATE OR REPLACE FUNCTION public.dash_kategori(p_dari date, p_sampai date, p_dompet uuid DEFAULT NULL)
RETURNS TABLE (kategori_id uuid, nama text, total bigint, banyak bigint)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT t.kategori_id, k.nama, SUM(t.jumlah)::bigint, COUNT(*)::bigint
  FROM public.transaksi t
  JOIN public.kategori k ON k.id = t.kategori_id AND k.user_id = t.user_id
  WHERE t.user_id = auth.uid() AND t.jenis = 'pengeluaran'
    AND t.tanggal BETWEEN p_dari AND p_sampai
    AND t.dari_dompet IN (SELECT id FROM public._dompet_dashboard(p_dompet))
  GROUP BY t.kategori_id, k.nama
  ORDER BY SUM(t.jumlah) DESC
$$;

-- 5 pengeluaran terbesar
CREATE OR REPLACE FUNCTION public.dash_terbesar(p_dari date, p_sampai date, p_dompet uuid DEFAULT NULL)
RETURNS TABLE (id uuid, tanggal date, jumlah bigint, keterangan text, kategori text, dompet text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT t.id, t.tanggal, t.jumlah, t.keterangan, k.nama, d.nama
  FROM public.transaksi t
  LEFT JOIN public.kategori k ON k.id = t.kategori_id AND k.user_id = t.user_id
  JOIN public.dompet d ON d.id = t.dari_dompet
  WHERE t.user_id = auth.uid() AND t.jenis = 'pengeluaran'
    AND t.tanggal BETWEEN p_dari AND p_sampai
    AND t.dari_dompet IN (SELECT w.id FROM public._dompet_dashboard(p_dompet) w)
  ORDER BY t.jumlah DESC, t.tanggal DESC
  LIMIT 5
$$;

-- 12 bulan yang berakhir di bulan p_sampai (untuk grafik evaluasi tahunan)
CREATE OR REPLACE FUNCTION public.dash_bulanan(p_sampai date, p_dompet uuid DEFAULT NULL)
RETURNS TABLE (bulan date, pemasukan bigint, pengeluaran bigint, biaya_admin bigint)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH w AS (SELECT id FROM public._dompet_dashboard(p_dompet)),
  b AS (
    SELECT x::date AS bulan
    FROM generate_series(
      (date_trunc('month', p_sampai) - interval '11 months')::date,
      date_trunc('month', p_sampai)::date, interval '1 month') x
  ),
  t AS (
    SELECT date_trunc('month', tanggal)::date AS bulan, jenis, jumlah, biaya, dari_dompet, ke_dompet
    FROM public.transaksi
    WHERE user_id = auth.uid()
      AND tanggal >= (date_trunc('month', p_sampai) - interval '11 months')::date
      AND tanggal <  (date_trunc('month', p_sampai) + interval '1 month')::date
  )
  SELECT b.bulan,
    COALESCE(SUM(t.jumlah) FILTER (WHERE t.jenis = 'pemasukan'   AND t.ke_dompet   IN (SELECT id FROM w)), 0)::bigint,
    COALESCE(SUM(t.jumlah) FILTER (WHERE t.jenis = 'pengeluaran' AND t.dari_dompet IN (SELECT id FROM w)), 0)::bigint,
    COALESCE(SUM(t.biaya)  FILTER (WHERE t.jenis = 'transfer'    AND t.dari_dompet IN (SELECT id FROM w)), 0)::bigint
  FROM b LEFT JOIN t ON t.bulan = b.bulan
  GROUP BY b.bulan
  ORDER BY b.bulan
$$;

REVOKE ALL ON FUNCTION public._dompet_dashboard(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION
  public.dash_ringkasan(date, date, uuid), public.dash_kategori(date, date, uuid),
  public.dash_terbesar(date, date, uuid), public.dash_bulanan(date, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.dash_ringkasan(date, date, uuid), public.dash_kategori(date, date, uuid),
  public.dash_terbesar(date, date, uuid), public.dash_bulanan(date, uuid)
  TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
