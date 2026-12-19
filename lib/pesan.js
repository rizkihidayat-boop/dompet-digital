// Menerjemahkan error Supabase/Postgres jadi pesan bahasa Indonesia yang ramah.
// Pakai: setPesanError(terjemahPesan(error))
export function terjemahPesan(error) {
  if (!error) return "";
  const kode = error.code || "";
  const teks = (error.message || "").toLowerCase();

  // --- login & daftar (Supabase Auth)
  if (teks.includes("invalid login credentials")) return "Email atau password salah.";
  if (teks.includes("user already registered")) return "Email ini sudah terdaftar. Coba masuk.";
  if (teks.includes("password should be at least")) return "Password terlalu pendek (minimal 6 karakter).";
  if (teks.includes("email not confirmed")) return "Email belum dikonfirmasi. Cek kotak masuk email lu.";
  if (teks.includes("unable to validate email") || teks.includes("invalid email")) return "Format email tidak valid.";
  if (teks.includes("rate limit") || teks.includes("too many requests")) return "Terlalu sering mencoba. Tunggu beberapa menit lalu coba lagi.";
  if (teks.includes("failed to fetch") || teks.includes("network")) return "Tidak bisa terhubung ke server. Cek koneksi internet.";

  // --- database
  if (kode === "23505") return "Nama itu sudah dipakai.";
  if (kode === "23503") return "Data yang dipilih tidak ditemukan atau bukan milik akun ini.";
  if (kode === "23514") return "Isian tidak memenuhi aturan (cek jumlah, jenis, dan dompet).";
  if (kode === "42501" || teks.includes("row-level security")) {
    return "Tidak diizinkan.";
  }
  if (kode === "PGRST301" || teks.includes("jwt")) return "Sesi habis. Silakan masuk lagi.";

  return "Terjadi kesalahan. Coba lagi.";
}
