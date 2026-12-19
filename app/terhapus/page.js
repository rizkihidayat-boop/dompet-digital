"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ambilDompetTerhapus, pulihkanDompet } from "../../lib/dompet";
import { rupiah, tanggalPendek } from "../../lib/format";
import { terjemahPesan } from "../../lib/pesan";

export default function DompetTerhapus() {
  const [daftar, setDaftar] = useState([]);
  const [memuat, setMemuat] = useState(true);
  const [pesanError, setPesanError] = useState("");

  async function muat() {
    setDaftar(await ambilDompetTerhapus());
    setMemuat(false);
  }
  useEffect(() => {
    ambilDompetTerhapus().then((hasil) => {
      setDaftar(hasil);
      setMemuat(false);
    });
  }, []);

  async function pulihkan(d) {
    setPesanError("");
    const { error } = await pulihkanDompet(d.id);
    if (error) {
      setPesanError(
        error.code === "23505"
          ? `Nama "${d.nama}" sudah dipakai dompet aktif. Ganti dulu nama dompet aktif itu, lalu pulihkan lagi.`
          : terjemahPesan(error)
      );
      return;
    }
    muat();
  }

  return (
    <main className="px-4 pb-4">
      <div className="flex items-center justify-between py-3">
        <h1 className="font-semibold">Dompet Terhapus</h1>
        <Link href="/pengaturan" className="text-sm text-blue-500">
          Kembali
        </Link>
      </div>
      {pesanError && <p className="mb-2 text-sm text-red-500">{pesanError}</p>}
      {memuat && <p className="text-sm text-gray-500">Memuat...</p>}
      {!memuat && daftar.length === 0 && <p className="text-sm text-gray-500">Tidak ada dompet yang dihapus.</p>}
      <ul className="divide-y dark:divide-gray-700">
        {daftar.map((d) => (
          <li key={d.id} className="flex items-center justify-between py-2 text-sm">
            <div>
              <p className="font-semibold">{d.nama}</p>
              <p className="text-xs text-gray-500">
                Dihapus {tanggalPendek(d.dihapus_pada.slice(0, 10))} · saldo {rupiah(d.saldo)}
              </p>
            </div>
            <button type="button" onClick={() => pulihkan(d)} className="font-semibold text-blue-500">
              Pulihkan
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
