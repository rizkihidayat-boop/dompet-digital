import buatClient from "./supabase";
import { jumlahHari, tambahHari, rentangBulan, geserBulan } from "./format";

const supabase = buatClient();

// KEPUTUSAN DESAIN (bisa diubah): apakah biaya admin transfer dihitung sebagai pengeluaran?
// true  = ya: "Pengeluaran" = pengeluaran + biaya admin, jadi selisih sama dengan perubahan saldo sebenarnya.
// false = tidak: biaya admin hanya ditampilkan sebagai catatan terpisah.
export const HITUNG_BIAYA_ADMIN = true;

async function rpc(nama, argumen) {
  const { data, error } = await supabase.rpc(nama, argumen);
  if (error) {
    console.error(`rpc ${nama} gagal:`, error);
    throw error;
  }
  return data;
}

function gabung(ringkasan) {
  const r = ringkasan || { pemasukan: 0, pengeluaran: 0, biaya_admin: 0, transfer_masuk: 0, transfer_keluar: 0 };
  const pemasukan = Number(r.pemasukan);
  const biaya = Number(r.biaya_admin);
  const pengeluaran = Number(r.pengeluaran) + (HITUNG_BIAYA_ADMIN ? biaya : 0);
  return {
    pemasukan,
    pengeluaran,
    biayaAdmin: biaya,
    selisih: pemasukan - pengeluaran,
    transferMasuk: Number(r.transfer_masuk),
    transferKeluar: Number(r.transfer_keluar),
  };
}

// Periode pembanding: untuk satu bulan penuh = bulan sebelumnya; untuk rentang bebas = rentang sama panjang tepat sebelumnya.
export function periodeSebelumnya(dari, sampai, modeBulan, bulan) {
  if (modeBulan) return rentangBulan(geserBulan(bulan, -1));
  const n = jumlahHari(dari, sampai);
  return { dari: tambahHari(dari, -n), sampai: tambahHari(dari, -1) };
}

// Mengambil semua data dashboard. Semua penjumlahan dikerjakan database.
export async function ambilDashboard({ dari, sampai, dompetId, pembanding }) {
  const p_dompet = dompetId || null;
  const [ring, ringLalu, kategori, terbesar, bulanan] = await Promise.all([
    rpc("dash_ringkasan", { p_dari: dari, p_sampai: sampai, p_dompet }),
    rpc("dash_ringkasan", { p_dari: pembanding.dari, p_sampai: pembanding.sampai, p_dompet }),
    rpc("dash_kategori", { p_dari: dari, p_sampai: sampai, p_dompet }),
    rpc("dash_terbesar", { p_dari: dari, p_sampai: sampai, p_dompet }),
    rpc("dash_bulanan", { p_sampai: sampai, p_dompet }),
  ]);
  return {
    ringkasan: gabung(ring?.[0]),
    sebelumnya: gabung(ringLalu?.[0]),
    kategori: (kategori || []).map((k) => ({ ...k, total: Number(k.total) })),
    terbesar: (terbesar || []).map((t) => ({ ...t, jumlah: Number(t.jumlah) })),
    bulanan: (bulanan || []).map((b) => {
      const biaya = Number(b.biaya_admin);
      return {
        bulan: b.bulan,
        pemasukan: Number(b.pemasukan),
        pengeluaran: Number(b.pengeluaran) + (HITUNG_BIAYA_ADMIN ? biaya : 0),
      };
    }),
  };
}
