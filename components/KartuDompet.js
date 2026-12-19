import Link from "next/link";
import { rupiah } from "../lib/format";

// Warna kartu bergantian: ungu, hitam, pink, biru
const WARNA = [
  "bg-gradient-to-br from-[#a77cf0] to-[#6f7bf7]",
  "bg-gradient-to-br from-[#1b1b2f] via-[#2a2250] to-[#5b3fb0]",
  "bg-gradient-to-br from-[#f472b6] to-[#ec4899]",
  "bg-gradient-to-br from-[#38bdf8] to-[#6366f1]",
];

// Kartu satu dompet (bisa digeser ke samping).
//  - Ketuk saldo -> dashboard dompet itu (kalau href diberikan)
//  - Tombol ×     -> minta hapus (kalau onHapus diberikan)
export default function KartuDompet({ nama, saldo, href, onHapus, punyaOrang = false, urutan = 0 }) {
  const teks = rupiah(saldo);
  const ukuran = teks.length > 13 ? "text-lg" : "text-2xl";
  const isiSaldo = <p className={`whitespace-nowrap font-bold ${ukuran}`}>{teks}</p>;
  return (
    <div className={`relative flex h-36 w-44 shrink-0 flex-col justify-between rounded-2xl p-3 text-white shadow-md ${WARNA[urutan % WARNA.length]}`}>
      <div className="flex items-start justify-between">
        <h3 className="truncate pr-2 text-sm font-semibold opacity-90">{nama}</h3>
        {onHapus && (
          <button type="button" onClick={onHapus} aria-label={`Hapus dompet ${nama}`} className="-mt-1 text-lg leading-none opacity-70 hover:opacity-100">
            ×
          </button>
        )}
      </div>
      <div>
        {href ? <Link href={href}>{isiSaldo}</Link> : isiSaldo}
        <p className="mt-1 text-xs opacity-80">{punyaOrang ? "punya orang" : "pribadi"}</p>
      </div>
    </div>
  );
}
