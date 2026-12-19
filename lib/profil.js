import buatClient from "./supabase";

const supabase = buatClient();

// Nama pengguna untuk ditampilkan di atas tab Dompet.
// Hanya kolom nama yang boleh dibaca dari tabel profil (pin_hash dikunci database).
export async function ambilNama() {
  const { data } = await supabase.from("profil").select("nama").maybeSingle();
  return data?.nama || "";
}
