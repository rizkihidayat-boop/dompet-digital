import Ikon from "./Ikon";
import { rupiah, tanggalPendek } from "../lib/format";

// Satu baris transaksi bergaya referensi: kotak ikon gelap, judul + info kiri, jumlah kanan.
// children = aksi tambahan di bawah baris (mis. tombol hapus).
export default function BarisTransaksi({ t, petaDompet, petaKategori, children }) {
  const judul =
    t.jenis === "transfer"
      ? `${petaDompet[t.dari_dompet] || "?"} → ${petaDompet[t.ke_dompet] || "?"}`
      : t.jenis === "pengeluaran"
        ? petaKategori[t.kategori_id] || "Pengeluaran"
        : "Pemasukan";
  const dompet = t.jenis === "pemasukan" ? petaDompet[t.ke_dompet] : t.jenis === "pengeluaran" ? petaDompet[t.dari_dompet] : "";
  const info = [tanggalPendek(t.tanggal), dompet, t.keterangan].filter(Boolean).join(" · ");
  const warna = t.jenis === "pemasukan" ? "text-green-600" : t.jenis === "pengeluaran" ? "text-red-500" : "text-gray-500";
  const tanda = t.jenis === "pemasukan" ? "+" : t.jenis === "pengeluaran" ? "-" : "";
  const ikon = t.jenis === "pemasukan" ? "masuk" : t.jenis === "pengeluaran" ? "keluar" : "transfer";
  return (
    <li className="py-2">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0f0f2d] text-white">
          <Ikon nama={ikon} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{judul}</p>
          <p className="truncate text-xs text-gray-500">{info}</p>
        </div>
        <div className="text-right">
          <p className={`whitespace-nowrap text-sm font-semibold ${warna}`}>
            {tanda}
            {rupiah(t.jumlah)}
          </p>
          <p className="text-xs text-gray-400">{t.jenis}</p>
          {Number(t.biaya) > 0 && <p className="whitespace-nowrap text-xs text-gray-500">+ admin {rupiah(t.biaya)}</p>}
        </div>
      </div>
      {children}
    </li>
  );
}
