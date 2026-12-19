-- =====================================================================
-- CATATAN PERUBAHAN DATABASE (Supabase) - Desember 2026
-- =====================================================================
-- Ini CATATAN dari SQL yang sudah dijalankan, supaya bisa dibaca ulang atau
-- dipakai membangun ulang. JANGAN dijalankan lagi di database yang sudah
-- berisi semua ini (akan error "already exists").
-- Ini BUKAN backup data. Untuk backup data/skema lengkap lihat README-BACKUP.txt.
--
-- Tabel profil, dompet, transaksi dibuat lebih dulu (lihat konsep bagian 6).
-- Trigger buat_profil_baru (isi baris profil saat user daftar) juga sudah ada
-- dan isinya tidak dicatat di sini.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Nama dompet unik per user (aktif saja, huruf besar/kecil diabaikan)
-- ---------------------------------------------------------------------
CREATE UNIQUE INDEX uniq_nama_dompet_aktif
ON dompet (user_id, lower(trim(nama)))
WHERE dihapus_pada IS NULL;


-- ---------------------------------------------------------------------
-- 2. Tabel kategori (dibuat sendiri oleh tiap user, awalnya kosong)
-- ---------------------------------------------------------------------
CREATE TABLE public.kategori (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id),
  nama         text NOT NULL CHECK (length(trim(nama)) > 0),
  dihapus_pada timestamptz,                       -- NULL = aktif (soft delete)
  dibuat_pada  timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX uniq_nama_kategori_aktif
ON public.kategori (user_id, lower(trim(nama)))
WHERE dihapus_pada IS NULL;

ALTER TABLE public.kategori ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.kategori TO authenticated;

CREATE POLICY "kategori_select" ON public.kategori
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "kategori_insert" ON public.kategori
  FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "kategori_update" ON public.kategori
  FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));


-- ---------------------------------------------------------------------
-- 3. Migrasi transaksi: kolom teks kategori diganti kategori_id
-- ---------------------------------------------------------------------
BEGIN;

UPDATE public.transaksi SET kategori = NULL
WHERE kategori IS NOT NULL AND length(trim(kategori)) = 0;

ALTER TABLE public.kategori ADD CONSTRAINT kategori_id_user_unik UNIQUE (id, user_id);

ALTER TABLE public.transaksi ADD COLUMN kategori_id uuid;

INSERT INTO public.kategori (user_id, nama)
SELECT DISTINCT ON (t.user_id, lower(trim(t.kategori))) t.user_id, trim(t.kategori)
FROM public.transaksi t
WHERE t.kategori IS NOT NULL
ORDER BY t.user_id, lower(trim(t.kategori)), t.dibuat_pada
ON CONFLICT DO NOTHING;

UPDATE public.transaksi t
SET kategori_id = k.id
FROM public.kategori k
WHERE t.kategori IS NOT NULL
  AND k.user_id = t.user_id
  AND k.dihapus_pada IS NULL
  AND lower(trim(k.nama)) = lower(trim(t.kategori));

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.transaksi WHERE kategori IS NOT NULL AND kategori_id IS NULL) THEN
    RAISE EXCEPTION 'Ada transaksi yang kategorinya belum tersambung, migrasi dibatalkan';
  END IF;
END $$;

ALTER TABLE public.transaksi DROP CONSTRAINT cek_pemasukan;
ALTER TABLE public.transaksi DROP CONSTRAINT cek_pengeluaran;
ALTER TABLE public.transaksi DROP CONSTRAINT cek_transfer;
ALTER TABLE public.transaksi DROP COLUMN kategori;

-- Kategori yang dipakai harus ada DAN milik user yang sama dengan transaksinya
ALTER TABLE public.transaksi
  ADD CONSTRAINT transaksi_kategori_fkey
  FOREIGN KEY (kategori_id, user_id) REFERENCES public.kategori (id, user_id);

ALTER TABLE public.transaksi ADD CONSTRAINT cek_pemasukan CHECK (
  (jenis <> 'pemasukan')
  OR (ke_dompet IS NOT NULL AND dari_dompet IS NULL AND kategori_id IS NULL)
);
ALTER TABLE public.transaksi ADD CONSTRAINT cek_transfer CHECK (
  (jenis <> 'transfer')
  OR (dari_dompet IS NOT NULL AND ke_dompet IS NOT NULL
      AND dari_dompet <> ke_dompet AND kategori_id IS NULL)
);
-- Pengeluaran WAJIB punya kategori. NOT VALID = berlaku untuk data baru saja.
ALTER TABLE public.transaksi ADD CONSTRAINT cek_pengeluaran CHECK (
  (jenis <> 'pengeluaran')
  OR (dari_dompet IS NOT NULL AND ke_dompet IS NULL AND kategori_id IS NOT NULL)
) NOT VALID;

CREATE INDEX idx_trx_kategori ON public.transaksi (kategori_id) WHERE kategori_id IS NOT NULL;

COMMIT;


-- ---------------------------------------------------------------------
-- 4. View saldo_dompet: saldo dihitung di database
-- ---------------------------------------------------------------------
-- security_invoker = true WAJIB: view dijalankan dengan hak user yang memanggil,
-- jadi RLS tetap berlaku. Tanpa ini, semua user bisa melihat dompet user lain.
CREATE OR REPLACE VIEW public.saldo_dompet
WITH (security_invoker = true) AS
SELECT
  d.id,
  d.nama,
  d.kepemilikan,
  d.rahasia,
  d.saldo_awal,
  d.dihapus_pada,
  d.dibuat_pada,
  (d.saldo_awal + COALESCE(p.perubahan, 0))::bigint AS saldo
FROM public.dompet d
LEFT JOIN (
  SELECT dompet_id, SUM(delta) AS perubahan
  FROM (
    -- uang masuk: pemasukan dan transfer masuk (hanya jumlah)
    SELECT ke_dompet AS dompet_id, jumlah AS delta
    FROM public.transaksi
    WHERE ke_dompet IS NOT NULL
    UNION ALL
    -- uang keluar: pengeluaran dan transfer keluar (jumlah + biaya admin)
    SELECT dari_dompet AS dompet_id, -(jumlah + biaya) AS delta
    FROM public.transaksi
    WHERE dari_dompet IS NOT NULL
  ) AS gerak
  GROUP BY dompet_id
) AS p ON p.dompet_id = d.id;

REVOKE ALL ON public.saldo_dompet FROM anon;
GRANT SELECT ON public.saldo_dompet TO authenticated;


-- ---------------------------------------------------------------------
-- 5. REFERENSI: bentuk tabel transaksi SETELAH migrasi
--    (dikirim dari Table Editor > Definition, jangan dijalankan)
-- ---------------------------------------------------------------------
-- create table public.transaksi (
--   id uuid not null,
--   user_id uuid not null default auth.uid (),
--   tanggal date not null default CURRENT_DATE,
--   jenis text not null,
--   jumlah bigint not null,
--   dari_dompet uuid null,
--   ke_dompet uuid null,
--   keterangan text null,
--   dibuat_pada timestamp with time zone not null default now(),
--   biaya bigint not null default 0,
--   kategori_id uuid null,
--   constraint transaksi_pkey primary key (id),
--   constraint transaksi_dari_dompet_fkey foreign KEY (dari_dompet) references dompet (id),
--   constraint transaksi_kategori_fkey foreign KEY (kategori_id, user_id) references kategori (id, user_id),
--   constraint transaksi_ke_dompet_fkey foreign KEY (ke_dompet) references dompet (id),
--   constraint transaksi_user_id_fkey foreign KEY (user_id) references auth.users (id) on delete CASCADE,
--   constraint cek_biaya check (((jenis = 'transfer'::text) or (biaya = 0))),
--   constraint transaksi_jumlah_check check ((jumlah > 0)),
--   constraint transaksi_jenis_check check ((jenis = any (array['pemasukan'::text,'pengeluaran'::text,'transfer'::text]))),
--   constraint cek_pemasukan check (((jenis <> 'pemasukan'::text) or ((ke_dompet is not null) and (dari_dompet is null) and (kategori_id is null)))),
--   constraint cek_pengeluaran check (((jenis <> 'pengeluaran'::text) or ((dari_dompet is not null) and (ke_dompet is null) and (kategori_id is not null)))) not VALID,
--   constraint cek_transfer check (((jenis <> 'transfer'::text) or ((dari_dompet is not null) and (ke_dompet is not null) and (dari_dompet <> ke_dompet) and (kategori_id is null)))),
--   constraint transaksi_biaya_check check ((biaya >= 0))
-- );
-- index: idx_trx_user_tgl (user_id, tanggal), idx_trx_dari (dari_dompet, tanggal),
--        idx_trx_ke (ke_dompet, tanggal), idx_trx_kategori (kategori_id) WHERE kategori_id IS NOT NULL
-- RLS policy transaksi: transaksi_select_sendiri, transaksi_insert_sendiri,
--        transaksi_update_sendiri, transaksi_delete_sendiri (isinya tidak dicatat di sini;
--        lihat Table Editor > RLS policies)
