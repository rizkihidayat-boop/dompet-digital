BACKUP APLIKASI DOMPET
======================
Dibuat: 9 Desember 2026

ISI ZIP
- app/, components/, lib/, public/   : kode aplikasi
- package.json + package-lock.json    : daftar library (versi persis)
- next.config.ts, tsconfig.json, eslint.config.mjs, .gitignore : setelan project
- .env.example                        : nama variabel yang dibutuhkan (TANPA nilai)
- database/catatan-database.sql       : catatan SQL yang sudah dijalankan di Supabase (bukan data)
- catatan/progres-dompet.txt          : progres + konteks untuk chat baru
- catatan/panduan-belajar-aplikasi-dompet.txt : penjelasan isi aplikasi

TIDAK IKUT (sengaja)
- node_modules/ dan .next/   : dibuat ulang otomatis (npm install)
- .env.local                 : berisi kunci Supabase lu, simpan sendiri di tempat aman
- DATA di database           : lihat bagian BACKUP DATABASE di bawah

CATATAN KONDISI KODE
- app/page.js dan lib/dompet.js adalah versi perbaikan terbaru: kartu dan total membaca kolom "saldo" dari view saldo_dompet (bukan saldo_awal). Dua file itu harus berubah bersamaan. Kalau saldo di kartu tidak mengikuti transaksi atau halaman crash "toLocaleString", cek dua file ini dulu.
- next.config.ts SUDAH tidak memakai cacheComponents dan partialPrefetching (itu bikin build gagal). Jangan dinyalakan lagi.
- allowedDevOrigins di next.config.ts berisi alamat IP laptop lu (untuk tes dari HP). Ganti kalau IP berubah.

CARA MEMULIHKAN DI KOMPUTER (atau folder baru)
1. Ekstrak zip ke folder baru.
2. Buka terminal di folder itu, jalankan: npm install
3. Salin .env.example jadi .env.local, isi dua nilainya dari Supabase (Project Settings > API: Project URL dan publishable key).
4. Jalankan: npm run dev, buka localhost:3000.

CARA PAKAI DI CHAT BARU
Upload zip ini (atau cukup catatan/progres-dompet.txt + file yang bermasalah) beserta konsep-aplikasi-dompet.md, lalu jelaskan masalahnya. Kalau mengirim zip project lagi, jangan sertakan node_modules, .next, dan .env.local.

BACKUP DATABASE (ini TERPISAH dari kode)
Zip ini cuma kode. Data dan struktur database ada di Supabase. Supaya aman:
- Supabase Dashboard > Database > Backups: lihat apakah paket lu menyediakan backup otomatis, dan sebelum perubahan besar lakukan backup manual kalau tersedia.
- Struktur satu tabel: Table Editor > pilih tabel > tab Definition (copy teksnya).
- Isi tabel: Table Editor > pilih tabel > menu ekspor CSV.
- database/catatan-database.sql di zip ini mencatat perubahan struktur yang sudah kita buat (tabel kategori, view saldo_dompet, aturan di transaksi).
Sebelum menjalankan SQL yang mengubah struktur tabel, ekspor dulu isi tabel yang terdampak jadi CSV.
