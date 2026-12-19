// Fungsi kecil untuk format angka dan tanggal. Dipakai di banyak halaman.

// 1234567 -> "Rp 1.234.567"  (angka negatif: "-Rp 1.000")
export function rupiah(angka) {
  const n = Number(angka) || 0;
  const teks = Math.abs(n).toLocaleString("id-ID");
  return `${n < 0 ? "-" : ""}Rp ${teks}`;
}

// Tanggal menurut jam perangkat (bukan UTC), format "YYYY-MM-DD"
export function tanggalHariIni() {
  return ubahKeTeks(new Date());
}

// Date -> "YYYY-MM-DD" memakai jam lokal
export function ubahKeTeks(d) {
  const tahun = d.getFullYear();
  const bulan = String(d.getMonth() + 1).padStart(2, "0");
  const hari = String(d.getDate()).padStart(2, "0");
  return `${tahun}-${bulan}-${hari}`;
}

// "2026-12" -> { dari: "2026-12-01", sampai: "2026-12-31" }
export function rentangBulan(bulanTeks) {
  const [t, b] = bulanTeks.split("-").map(Number);
  const akhir = new Date(t, b, 0).getDate(); // hari ke-0 bulan berikutnya = hari terakhir bulan ini
  return {
    dari: `${t}-${String(b).padStart(2, "0")}-01`,
    sampai: `${t}-${String(b).padStart(2, "0")}-${String(akhir).padStart(2, "0")}`,
  };
}

// "2026-12" -> bulan sebelumnya "2026-11" (delta = -1) atau sesudahnya (delta = 1)
export function geserBulan(bulanTeks, delta) {
  const [t, b] = bulanTeks.split("-").map(Number);
  const d = new Date(t, b - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function bulanIni() {
  return tanggalHariIni().slice(0, 7);
}

// Selisih hari antara dua tanggal teks, inklusif ("2026-12-01" s.d. "2026-12-01" = 1 hari)
export function jumlahHari(dari, sampai) {
  const a = new Date(`${dari}T00:00:00`);
  const b = new Date(`${sampai}T00:00:00`);
  return Math.round((b - a) / 86400000) + 1;
}

// Geser tanggal teks sebanyak n hari
export function tambahHari(tanggal, n) {
  const d = new Date(`${tanggal}T00:00:00`);
  d.setDate(d.getDate() + n);
  return ubahKeTeks(d);
}

const NAMA_BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

// "2026-12-09" -> "9 Des 2026"
export function tanggalPendek(tanggal) {
  const [t, b, h] = tanggal.split("-").map(Number);
  return `${h} ${NAMA_BULAN[b - 1]} ${t}`;
}

// "2026-12-01" -> "Des 26" (label grafik)
export function labelBulan(tanggal) {
  const [t, b] = tanggal.split("-").map(Number);
  return `${NAMA_BULAN[b - 1]} ${String(t).slice(2)}`;
}

// "2026-12" -> "Desember 2026"
export function namaBulanPanjang(bulanTeks) {
  const PANJANG = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const [t, b] = bulanTeks.split("-").map(Number);
  return `${PANJANG[b - 1]} ${t}`;
}
