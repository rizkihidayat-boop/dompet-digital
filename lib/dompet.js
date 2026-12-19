import buatClient from "./supabase";

const supabase = buatClient();

// Dompet aktif (belum dihapus) beserta saldo. Dipakai halaman utama dan dropdown form.
// Secara bawaan dompet rahasia TIDAK ikut. Dengan { termasukRahasia: true } dompet rahasia
// ikut, tapi database tetap hanya mengirimnya kalau PIN sedang terbuka.
export async function ambilDompet({ termasukRahasia = false } = {}) {
  let query = supabase
    .from("saldo_dompet")
    .select("id, nama, saldo, kepemilikan, rahasia")
    .is("dihapus_pada", null);
  if (!termasukRahasia) query = query.eq("rahasia", false);
  const { data, error } = await query.order("dibuat_pada", { ascending: true });
  if (error) {
    console.error("Gagal mengambil data dompet:", error);
    return [];
  }
  return data;
}

// Dompet rahasia yang aktif. Kosong kalau PIN tertutup (diblok database).
export async function ambilDompetRahasia() {
  const { data, error } = await supabase
    .from("saldo_dompet")
    .select("id, nama, saldo, kepemilikan, rahasia")
    .is("dihapus_pada", null)
    .eq("rahasia", true)
    .order("dibuat_pada", { ascending: true });
  if (error) {
    console.error("Gagal mengambil dompet rahasia:", error);
    return [];
  }
  return data;
}

// Dompet yang sudah dihapus (soft delete), untuk menu pemulihan.
export async function ambilDompetTerhapus() {
  const { data, error } = await supabase
    .from("saldo_dompet")
    .select("id, nama, saldo, kepemilikan, rahasia, dihapus_pada")
    .not("dihapus_pada", "is", null)
    .order("dihapus_pada", { ascending: false });
  if (error) {
    console.error("Gagal mengambil dompet terhapus:", error);
    return [];
  }
  return data;
}

// Satu dompet (untuk judul dashboard). null kalau tidak ada / tidak boleh dilihat.
export async function ambilSatuDompet(id) {
  const { data } = await supabase
    .from("saldo_dompet")
    .select("id, nama, saldo, kepemilikan, rahasia, dihapus_pada")
    .eq("id", id)
    .maybeSingle();
  return data;
}

// Semua dompet (aktif + terhapus) sebagai peta id -> nama. Dipakai History.
export async function ambilPetaNamaDompet() {
  const { data } = await supabase.from("saldo_dompet").select("id, nama");
  const peta = {};
  (data || []).forEach((d) => (peta[d.id] = d.nama));
  return peta;
}

// Hapus = soft delete (isi dihapus_pada). Tidak ada DELETE sungguhan di database.
export async function hapusDompet(id) {
  return await supabase
    .from("dompet")
    .update({ dihapus_pada: new Date().toISOString() })
    .eq("id", id);
}

// Pulihkan dompet terhapus. Kalau namanya bentrok dengan dompet aktif, database menolak (kode 23505).
export async function pulihkanDompet(id) {
  return await supabase.from("dompet").update({ dihapus_pada: null }).eq("id", id);
}
