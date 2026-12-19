import buatClient from "./supabase";

const supabase = buatClient();

// Kolom persis sama dengan database, TERMASUK id dan user_id, supaya relasi tidak putus saat di-import lagi.
const TABEL = {
  dompet: "id,user_id,nama,kepemilikan,rahasia,saldo_awal,dihapus_pada,dibuat_pada",
  kategori: "id,user_id,nama,dihapus_pada,dibuat_pada",
  transaksi: "id,user_id,tanggal,jenis,jumlah,dari_dompet,ke_dompet,keterangan,dibuat_pada,biaya,kategori_id",
};

// Satu sel CSV: kosong untuk null, tanda kutip digandakan.
function sel(nilai) {
  if (nilai === null || nilai === undefined) return "";
  const teks = String(nilai);
  return /[",\n\r]/.test(teks) ? `"${teks.replace(/"/g, '""')}"` : teks;
}

// Ambil SEMUA baris (Supabase membatasi 1000 baris per request, jadi diambil bertahap).
export async function buatCsv(nama) {
  const kolom = TABEL[nama];
  const daftarKolom = kolom.split(",");
  const baris = [];
  const ukuran = 1000;
  for (let dari = 0; ; dari += ukuran) {
    const { data, error } = await supabase
      .from(nama)
      .select(kolom)
      .order("id", { ascending: true })
      .range(dari, dari + ukuran - 1);
    if (error) throw error;
    baris.push(...data);
    if (data.length < ukuran) break;
  }
  const isi = [daftarKolom.join(","), ...baris.map((b) => daftarKolom.map((k) => sel(b[k])).join(","))];
  // BOM di depan supaya Excel membaca UTF-8 dengan benar
  return { teks: "\uFEFF" + isi.join("\r\n"), jumlah: baris.length };
}

export function unduh(namaFile, teks) {
  const blob = new Blob([teks], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = namaFile;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
