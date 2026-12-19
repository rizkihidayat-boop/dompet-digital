"use client";
import { useState } from "react";
import Link from "next/link";
import { buatCsv, unduh } from "../../lib/backup";
import { tanggalHariIni } from "../../lib/format";
import { terjemahPesan } from "../../lib/pesan";

const BERKAS = [
  { tabel: "dompet", label: "1. Dompet" },
  { tabel: "kategori", label: "2. Kategori" },
  { tabel: "transaksi", label: "3. Transaksi" },
];

export default function Backup() {
  const [sibuk, setSibuk] = useState("");
  const [pesan, setPesan] = useState("");
  const [pesanError, setPesanError] = useState("");

  async function ekspor(tabel) {
    setSibuk(tabel);
    setPesan("");
    setPesanError("");
    try {
      const { teks, jumlah } = await buatCsv(tabel);
      unduh(`${tabel}-${tanggalHariIni()}.csv`, teks);
      setPesan(`${tabel}: ${jumlah} baris diunduh.`);
    } catch (error) {
      console.error(error);
      setPesanError(terjemahPesan(error));
    }
    setSibuk("");
  }

  return (
    <main className="px-4 pb-4">
      <div className="flex items-center justify-between py-3">
        <h1 className="font-semibold">Backup Data</h1>
        <Link href="/pengaturan" className="text-sm text-blue-500">
          Kembali
        </Link>
      </div>
      <p className="mb-3 text-sm text-gray-600 dark:text-gray-300">
        Unduh ketiga file ini secara berkala. File CSV bisa dibuka di Excel. ID ikut disimpan supaya
        relasi antar data tidak putus kalau di-import lagi.
      </p>
      <div className="flex flex-col gap-2">
        {BERKAS.map((b) => (
          <button
            key={b.tabel}
            type="button"
            onClick={() => ekspor(b.tabel)}
            disabled={sibuk !== ""}
            className="rounded-lg bg-blue-500 py-2 font-semibold text-white disabled:opacity-50"
          >
            {sibuk === b.tabel ? "Menyiapkan..." : `Unduh ${b.label}`}
          </button>
        ))}
      </div>
      {pesan && <p className="mt-3 text-sm text-green-600">{pesan}</p>}
      {pesanError && <p className="mt-3 text-sm text-red-500">{pesanError}</p>}
      <div className="mt-4 text-xs text-gray-500">
        <p>
          <b>Memulihkan:</b> di Supabase &gt; Table Editor, import CSV dengan urutan dompet, lalu
          kategori, lalu transaksi.
        </p>
      </div>
    </main>
  );
}
