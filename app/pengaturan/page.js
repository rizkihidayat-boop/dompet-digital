"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import buatClient from "../../lib/supabase";
import { ambilNama } from "../../lib/profil";
import { rupiah } from "../../lib/format";
import { terjemahPesan } from "../../lib/pesan";
import PengaturanPin from "../../components/PengaturanPin";
import { useRahasia } from "../../components/RahasiaProvider";

const supabase = buatClient();
const kelasLink = "block border-b py-3 dark:border-gray-700";

export default function Pengaturan() {
  const router = useRouter();
  const { kunciSemua } = useRahasia();
  const [nama, setNama] = useState("");
  const [hasilCek, setHasilCek] = useState(null);
  const [sedangCek, setSedangCek] = useState(false);
  const [pesanError, setPesanError] = useState("");

  useEffect(() => {
    ambilNama().then(setNama);
  }, []);

  // Query pengecek checkpoint: bandingkan saldo checkpoint vs hitung ulang penuh
  async function cekSaldo() {
    setSedangCek(true);
    setPesanError("");
    setHasilCek(null);
    const { data, error } = await supabase.rpc("cek_checkpoint");
    setSedangCek(false);
    if (error) {
      setPesanError(terjemahPesan(error));
      return;
    }
    setHasilCek(data);
  }

  async function logOut() {
    await kunciSemua(); // kunci dulu, sebelum signOut
    await supabase.auth.signOut();
    router.push("/login");
  }

  const salah = hasilCek ? hasilCek.filter((h) => !h.cocok) : [];

  return (
    <main className="px-4 pb-4">
      <div className="flex items-center justify-between py-3">
        <h1 className="font-semibold">Pengaturan{nama ? ` · ${nama}` : ""}</h1>
        <Link href="/" className="text-sm text-blue-500">
          Kembali
        </Link>
      </div>
      <Link href="/kategori" className={kelasLink}>
        Kelola kategori
      </Link>
      <Link href="/terhapus" className={kelasLink}>
        Dompet terhapus
      </Link>
      <Link href="/backup" className={kelasLink}>
        Backup data (CSV)
      </Link>
      <PengaturanPin />

      <div className="border-b py-3 dark:border-gray-700">
        <button type="button" onClick={cekSaldo} disabled={sedangCek} className="text-left disabled:opacity-50">
          {sedangCek ? "Memeriksa..." : "Cek keandalan saldo"}
        </button>
        <p className="text-xs text-gray-500">Membandingkan saldo cepat (checkpoint) dengan hitung ulang penuh.</p>
        {pesanError && <p className="mt-1 text-sm text-red-500">{pesanError}</p>}
        {hasilCek && salah.length === 0 && (
          <p className="mt-1 text-sm text-green-600">Semua {hasilCek.length} dompet cocok.</p>
        )}
        {salah.length > 0 && (
          <div className="mt-1 text-sm text-red-500">
            <p>Ada saldo yang tidak cocok:</p>
            <ul>
              {salah.map((h) => (
                <li key={h.dompet_id}>
                  {h.nama}: checkpoint {rupiah(h.saldo_checkpoint)}, seharusnya {rupiah(h.saldo_penuh)}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <button type="button" onClick={logOut} className="py-3 text-blue-500">
        Keluar
      </button>
    </main>
  );
}
