import buatClient from "./supabase";

const supabase = buatClient();

export const UKURAN_HALAMAN = 30;

// Satu halaman History (pagination). halaman mulai dari 0.
// Urutan: tanggal terbaru dulu, lalu waktu input, lalu id (supaya urutan stabil antar halaman).
// Nama dompet/kategori TIDAK diambil lewat join; History memakai peta nama dari lib/dompet.js dan lib/kategori.js.
export async function ambilHistory({ halaman = 0, dompetId = "", jenis = "" } = {}) {
  const dari = halaman * UKURAN_HALAMAN;
  let query = supabase
    .from("transaksi")
    .select("id, tanggal, jenis, jumlah, biaya, keterangan, dari_dompet, ke_dompet, kategori_id");
  if (dompetId) query = query.or(`dari_dompet.eq.${dompetId},ke_dompet.eq.${dompetId}`);
  if (jenis) query = query.eq("jenis", jenis);
  const { data, error } = await query
    .order("tanggal", { ascending: false })
    .order("dibuat_pada", { ascending: false })
    .order("id", { ascending: false })
    .range(dari, dari + UKURAN_HALAMAN - 1);
  return { data: data || [], error, adaLagi: (data || []).length === UKURAN_HALAMAN };
}

// Hapus transaksi. Saldo ikut menyesuaikan karena dihitung dari transaksi,
// dan checkpoint bulanan dihitung ulang otomatis oleh trigger di database.
export async function hapusTransaksi(id) {
  return await supabase.from("transaksi").delete().eq("id", id);
}
