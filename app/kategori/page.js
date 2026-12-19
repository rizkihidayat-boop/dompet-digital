"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ambilKategori, tambahKategori, gantiNamaKategori, hapusKategori } from "../../lib/kategori";
import { terjemahPesan } from "../../lib/pesan";

export default function KelolaKategori() {
  const [daftar, setDaftar] = useState([]);
  const [memuat, setMemuat] = useState(true);
  const [baru, setBaru] = useState("");
  const [sedangUbah, setSedangUbah] = useState(""); // id yang namanya sedang diedit
  const [namaUbah, setNamaUbah] = useState("");
  const [akanHapus, setAkanHapus] = useState("");
  const [pesanError, setPesanError] = useState("");

  async function muat() {
    setDaftar(await ambilKategori());
    setMemuat(false);
  }
  useEffect(() => {
    ambilKategori().then((hasil) => {
      setDaftar(hasil);
      setMemuat(false);
    });
  }, []);

  async function tambah(e) {
    e.preventDefault();
    setPesanError("");
    if (!baru.trim()) return;
    const { error } = await tambahKategori(baru);
    if (error) {
      setPesanError(error.code === "23505" ? "Kategori itu sudah ada." : terjemahPesan(error));
      return;
    }
    setBaru("");
    muat();
  }

  async function simpanNama(id) {
    setPesanError("");
    if (!namaUbah.trim()) return;
    const { error } = await gantiNamaKategori(id, namaUbah);
    if (error) {
      setPesanError(error.code === "23505" ? "Kategori itu sudah ada." : terjemahPesan(error));
      return;
    }
    setSedangUbah("");
    muat();
  }

  async function hapus(id) {
    setPesanError("");
    const { error } = await hapusKategori(id);
    if (error) {
      setPesanError(terjemahPesan(error));
      return;
    }
    setAkanHapus("");
    muat();
  }

  return (
    <main className="px-4 pb-4">
      <div className="flex items-center justify-between py-3">
        <h1 className="font-semibold">Kelola Kategori</h1>
        <Link href="/pengaturan" className="text-sm text-blue-500">
          Kembali
        </Link>
      </div>
      <form onSubmit={tambah} className="mb-3 flex gap-2">
        <input
          type="text"
          value={baru}
          onChange={(e) => setBaru(e.target.value)}
          placeholder="Kategori baru"
          className="w-full rounded-lg border border-gray-300 p-2 text-sm dark:bg-gray-800"
        />
        <button type="submit" className="rounded-lg bg-blue-500 px-3 text-sm font-semibold text-white">
          Tambah
        </button>
      </form>
      {pesanError && <p className="mb-2 text-sm text-red-500">{pesanError}</p>}
      {memuat && <p className="text-sm text-gray-500">Memuat...</p>}
      {!memuat && daftar.length === 0 && <p className="text-sm text-gray-500">Belum ada kategori.</p>}
      <ul className="divide-y dark:divide-gray-700">
        {daftar.map((k) => (
          <li key={k.id} className="py-2 text-sm">
            {sedangUbah === k.id ? (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={namaUbah}
                  onChange={(e) => setNamaUbah(e.target.value)}
                  className="w-full rounded border px-2 py-1 dark:bg-gray-800"
                  autoFocus
                />
                <button type="button" onClick={() => simpanNama(k.id)} className="font-semibold text-blue-500">
                  Simpan
                </button>
                <button type="button" onClick={() => setSedangUbah("")} className="text-gray-500">
                  Batal
                </button>
              </div>
            ) : akanHapus === k.id ? (
              <div className="flex items-center justify-between">
                <span>Hapus &quot;{k.nama}&quot;? Transaksi lama tetap menyimpan namanya.</span>
                <span className="flex gap-2">
                  <button type="button" onClick={() => hapus(k.id)} className="font-semibold text-red-500">
                    Hapus
                  </button>
                  <button type="button" onClick={() => setAkanHapus("")} className="text-gray-500">
                    Batal
                  </button>
                </span>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <span>{k.nama}</span>
                <span className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSedangUbah(k.id);
                      setNamaUbah(k.nama);
                    }}
                    className="text-blue-500"
                  >
                    Ubah
                  </button>
                  <button type="button" onClick={() => setAkanHapus(k.id)} className="text-gray-400">
                    Hapus
                  </button>
                </span>
              </div>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
