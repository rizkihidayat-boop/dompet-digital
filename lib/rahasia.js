import buatClient from "./supabase";

const supabase = buatClient();

// Semua fungsi di sini memanggil fungsi di database (rpc). PIN dicek DI SERVER, bukan di aplikasi.
// Hasilnya berbentuk { ok: true } atau { ok: false, alasan: "...", ... }.

// Penanda di localStorage: "sesi mungkin masih terbuka di database dan belum pasti sudah dikunci".
// Dihapus HANYA setelah database mengonfirmasi kunci. Kalau aplikasi keburu ditutup sebelum
// perintah kunci sampai, penanda ini membuat aplikasi mengunci dulu sebelum menampilkan apa pun
// pada saat dibuka lagi.
const PENANDA = "perlu_kunci";
export function perluKunci() {
  try {
    return localStorage.getItem(PENANDA) === "1";
  } catch {
    return false;
  }
}
function tandai(nilai) {
  try {
    if (nilai) localStorage.setItem(PENANDA, "1");
    else localStorage.removeItem(PENANDA);
  } catch {
    // localStorage tidak tersedia: abaikan
  }
}

// Perintah kunci yang masih berjalan. Membuka PIN menunggu ini selesai dulu,
// supaya kunci yang terlambat tiba tidak mengunci sesi yang baru dibuka.
let kunciBerjalan = Promise.resolve();

async function panggil(nama, argumen) {
  const { data, error } = await supabase.rpc(nama, argumen);
  if (error) {
    console.error(`rpc ${nama} gagal:`, error.code, error.message);
    return { ok: false, alasan: "error" };
  }
    return data ?? { ok: false, alasan: "error" };
}

// { ada_pin, terbuka, terkunci_sampai }
export async function statusPin() {
  const { data, error } = await supabase.rpc("status_pin");
  if (error || !data) return { ada_pin: false, terbuka: false, terkunci_sampai: null };
  return data;
}

export async function buatPin(pin) {
  await kunciBerjalan;
  const hasil = await panggil("buat_pin", { p_pin: pin });
  // buat_pin membuka sesi di database; aplikasi tidak ikut terbuka, jadi langsung dikunci lagi
  if (hasil.ok) await kunciRahasia();
  return hasil;
}

export async function bukaRahasia(pin) {
  await kunciBerjalan;
  tandai(true); // ditandai SEBELUM dibuka: kalau app mati di tengah jalan, tetap akan dikunci
  const hasil = await panggil("buka_rahasia", { p_pin: pin });
  if (!hasil.ok) {
    // "error" = jaringan/RPC gagal: server mungkin sempat membuka sesi, jadi penanda JANGAN dihapus
    if (hasil.alasan === "error") await kunciRahasia();
    else tandai(false); // PIN salah/terkunci dll: server pasti menolak, aman dihapus
  }
  return hasil; // <- baris ini WAJIB ada, di luar blok if
}

export const ubahPin = (lama, baru) => panggil("ubah_pin", { p_pin_lama: lama, p_pin_baru: baru });
export const resetPin = (password, baru) => panggil("reset_pin", { p_password: password, p_pin_baru: baru });

// Kunci di database. Penanda baru dihapus kalau database benar-benar menjawab sukses.
export async function kunciRahasia() {
  tandai(true);
  kunciBerjalan = Promise.resolve(supabase.rpc("kunci_rahasia"))
    .then(({ error }) => {
      if (!error) tandai(false);
    })
    .catch(() => {});
  await kunciBerjalan;
}

// Menambah masa buka 5 menit selama user masih aktif.
export async function perpanjangRahasia() {
  const { data } = await supabase.rpc("perpanjang_rahasia");
  return data === true;
}

// Teks pesan untuk hasil gagal
export function pesanPin(hasil) {
  switch (hasil.alasan) {
    case "salah":
      return `PIN salah. Sisa percobaan: ${hasil.sisa_percobaan}.`;
    case "terkunci": {
      const jam = new Date(hasil.terkunci_sampai).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
      return `Terlalu banyak percobaan. Terkunci sampai ${jam}.`;
    }
    case "format":
      return "PIN harus 4 sampai 6 angka.";
    case "sudah_ada":
      return "PIN sudah pernah dibuat.";
    case "belum_ada_pin":
      return "PIN belum dibuat.";
    default:
      return "Terjadi kesalahan. Coba lagi.";
  }
}
