import buatClient from "./supabase";

const supabase = buatClient();

// Ambil kategori aktif milik user yang sedang login, yang paling lama dibuat di atas.
// RLS di database memastikan yang keluar cuma kategori milik sendiri.
export async function ambilKategori() {
  const { data, error } = await supabase
    .from("kategori")
    .select("id, nama")
    .is("dihapus_pada", null)
    .order("dibuat_pada", { ascending: true });

  if (error) {
    console.error("Gagal mengambil kategori:", error);
    return [];
  }
  return data;
}

// Semua kategori (aktif + terhapus) sebagai peta id -> nama. Dipakai History,
// supaya transaksi lama tetap tahu nama kategorinya walau kategori sudah dihapus.
export async function ambilPetaKategori() {
  const { data } = await supabase.from("kategori").select("id, nama");
  const peta = {};
  (data || []).forEach((k) => (peta[k.id] = k.nama));
  return peta;
}

// Tambah satu kategori. Mengembalikan { data, error } supaya pemanggil yang menentukan
// pesan apa yang ditampilkan. data = baris yang baru dibuat ({ id, nama }).
export async function tambahKategori(nama) {
  return await supabase
    .from("kategori")
    .insert({ nama: nama.trim() }) // user_id diisi database otomatis
    .select("id, nama")
    .single();
}

// Ganti nama kategori. Nama kembar ditolak database (kode 23505).
export async function gantiNamaKategori(id, nama) {
  return await supabase.from("kategori").update({ nama: nama.trim() }).eq("id", id);
}

// Hapus-lunak: transaksi lama tetap menyimpan kategori_id, jadi namanya tetap terbaca di History.
export async function hapusKategori(id) {
  return await supabase
    .from("kategori")
    .update({ dihapus_pada: new Date().toISOString() })
    .eq("id", id);
}
