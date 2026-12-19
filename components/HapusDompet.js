"use client";
import { useState } from "react";
import { rupiah } from "../lib/format";

const KATA_KUNCI = "hapus dompet";

// Jendela konfirmasi hapus dompet.
//  - Saldo harus 0 (dipindahkan lewat Transfer dulu), supaya uang tidak "menghilang" dari total.
//  - Harus mengetik "hapus dompet" persis.
export default function HapusDompet({ dompet, onBatal, onKonfirmasi, loading, pesanError }) {
  const [ketik, setKetik] = useState("");
  const saldoNol = Number(dompet.saldo) === 0;
  const cocok = ketik.trim().toLowerCase() === KATA_KUNCI;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-6">
      <div className="w-full max-w-sm rounded-lg bg-white p-4 dark:bg-gray-900">
        <h2 className="mb-2 text-lg font-semibold">Hapus dompet {dompet.nama}?</h2>
        {saldoNol ? (
          <>
            <p className="mb-2 text-sm text-gray-600 dark:text-gray-300">
              Dompet akan disembunyikan, riwayat transaksinya tetap aman, dan bisa dipulihkan
              dari menu Pengaturan &gt; Dompet terhapus.
            </p>
            <p className="mb-1 text-sm">
              Ketik <b>{KATA_KUNCI}</b> untuk melanjutkan:
            </p>
            <input
              type="text"
              value={ketik}
              onChange={(e) => setKetik(e.target.value)}
              className="mb-3 w-full rounded border px-3 py-2 dark:bg-gray-800"
              autoCapitalize="none"
              autoCorrect="off"
            />
          </>
        ) : (
          <p className="mb-3 text-sm text-gray-600 dark:text-gray-300">
            Saldo dompet ini masih {rupiah(dompet.saldo)}. Dompet hanya bisa dihapus kalau saldonya
            0. Pindahkan dulu lewat tab Transaksi &gt; Transfer.
          </p>
        )}
        {pesanError && <p className="mb-2 text-sm text-red-500">{pesanError}</p>}
        <div className="flex gap-2">
          <button type="button" onClick={onBatal} className="flex-1 rounded bg-zinc-200 py-2 dark:bg-gray-700">
            {saldoNol ? "Batal" : "Tutup"}
          </button>
          {saldoNol && (
            <button
              type="button"
              disabled={!cocok || loading}
              onClick={onKonfirmasi}
              className="flex-1 rounded bg-red-500 py-2 font-semibold text-white disabled:opacity-40"
            >
              {loading ? "Menghapus..." : "Hapus"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
