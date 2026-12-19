-- =====================================================================
-- 05. PERBAIKAN: cek_checkpoint() membocorkan dompet rahasia saat PIN tertutup
-- Sebelumnya fungsi ini mengembalikan id dan saldo SEMUA dompet, termasuk yang rahasia
-- (hanya namanya yang disembunyikan). Sekarang dompet rahasia hanya ikut diperiksa
-- kalau PIN sedang terbuka. Jalankan SEKALI di Supabase > SQL Editor.
-- =====================================================================
BEGIN;

CREATE OR REPLACE FUNCTION public.cek_checkpoint()
RETURNS TABLE (dompet_id uuid, nama text, saldo_checkpoint bigint, saldo_penuh bigint, cocok boolean)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT d.id, d.nama,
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

NOTIFY pgrst, 'reload schema';
COMMIT;
