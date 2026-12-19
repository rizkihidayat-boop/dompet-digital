"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ambilHistory } from "../../lib/transaksi";
import { hapusTransaksi } from "../../lib/transaksi";
import { ambilDompet, ambilPetaNamaDompet } from "../../lib/dompet";
import { ambilPetaKategori } from "../../lib/kategori";
import { terjemahPesan } from "../../lib/pesan";
import BarisTransaksi from "../../components/BarisTransaksi";

const kelasInput = "w-full rounded-lg border border-gray-300 p-2 text-sm dark:bg-gray-800 dark:text-white";

export default function History() {
  const [baris, setBaris] = useState([]);
  const [halaman, setHalaman] = useState(0);
  const [adaLagi, setAdaLagi] = useState(false);
  const [memuat, setMemuat] = useState(true);
  const [pesanError, setPesanError] = useState("");
  const [filterDompet, setFilterDompet] = useState("");
  const [filterJenis, setFilterJenis] = useState("");
  const [daftarDompet, setDaftarDompet] = useState([]);
  const [petaDompet, setPetaDompet] = useState({});
  const [petaKategori, setPetaKategori] = useState({});
  const [akanHapus, setAkanHapus] = useState(""); // id transaksi yang menunggu konfirmasi
  const penanda = useRef(null);
  const tiket = useRef(0); // untuk mengabaikan respon lama kalau filter keburu berganti

  // Sekali di awal: daftar dompet untuk filter + peta nama
  useEffect(() => {
    ambilDompet({ termasukRahasia: true }).then(setDaftarDompet);
    ambilPetaNamaDompet().then(setPetaDompet);
    ambilPetaKategori().then(setPetaKategori);
  }, []);

  // Mengambil satu halaman dan memasukkannya ke daftar (nomor 0 = mulai dari awal).
  // Semua setState di sini terjadi SESUDAH await, jadi aman dipanggil dari effect.
  const ambil = useCallback(async (nomor, dompetId, jenis) => {
    const saya = ++tiket.current;
    const { data, error, adaLagi: lagi } = await ambilHistory({ halaman: nomor, dompetId, jenis });
    if (saya !== tiket.current) return; // filter keburu berganti: abaikan respon lama
    if (error) {
      setPesanError(terjemahPesan(error));
      setMemuat(false);
      return;
    }
    setPesanError("");
    setBaris((lama) => (nomor === 0 ? data : [...lama, ...data]));
    setHalaman(nomor);
    setAdaLagi(lagi);
    setMemuat(false);
  }, []);

  // Pemuatan pertama. setState dilakukan di dalam .then (setelah data datang), bukan langsung di effect.
  useEffect(() => {
    const saya = ++tiket.current;
    ambilHistory({ halaman: 0 }).then(({ data, error, adaLagi: lagi }) => {
      if (saya !== tiket.current) return;
      if (error) setPesanError(terjemahPesan(error));
      setBaris(data);
      setAdaLagi(lagi);
      setMemuat(false);
    });
  }, []);

  // Filter berubah: ulang dari halaman pertama (dipanggil dari event, bukan effect)
  function ubahDompet(nilai) {
    setFilterDompet(nilai);
    setMemuat(true);
    ambil(0, nilai, filterJenis);
  }
  function ubahJenis(nilai) {
    setFilterJenis(nilai);
    setMemuat(true);
    ambil(0, filterDompet, nilai);
  }
  function muatLagi() {
    setMemuat(true);
    ambil(halaman + 1, filterDompet, filterJenis);
  }

  // Gulir sampai bawah => muat halaman berikutnya
  useEffect(() => {
    const el = penanda.current;
    if (!el) return;
    const pengamat = new IntersectionObserver((entri) => {
      if (entri[0].isIntersecting && adaLagi && !memuat) {
        muatLagi();
      }
    });
    pengamat.observe(el);
    return () => pengamat.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adaLagi, memuat, halaman, filterDompet, filterJenis]);

  async function konfirmasiHapus(id) {
    const { error } = await hapusTransaksi(id);
    if (error) {
      setPesanError(terjemahPesan(error));
      return;
    }
    setBaris((lama) => lama.filter((b) => b.id !== id));
    setAkanHapus("");
  }

  return (
    <main className="px-4 pb-4">
      <h1 className="py-3 font-semibold">History</h1>
      <div className="mb-3 flex gap-2">
        <select value={filterDompet} onChange={(e) => ubahDompet(e.target.value)} className={kelasInput}>
          <option value="">Semua dompet</option>
          {daftarDompet.map((d) => (
            <option key={d.id} value={d.id}>
              {d.nama}
            </option>
          ))}
        </select>
        <select value={filterJenis} onChange={(e) => ubahJenis(e.target.value)} className={kelasInput}>
          <option value="">Semua jenis</option>
          <option value="pengeluaran">Pengeluaran</option>
          <option value="pemasukan">Pemasukan</option>
          <option value="transfer">Transfer</option>
        </select>
      </div>

      {pesanError && <p className="mb-2 text-sm text-red-500">{pesanError}</p>}
      {!memuat && baris.length === 0 && !pesanError && (
        <p className="text-sm text-gray-500">Belum ada transaksi.</p>
      )}

      <ul className="divide-y divide-white/70 rounded-2xl bg-white/70 px-3">
        {baris.map((t) => (
          <BarisTransaksi key={t.id} t={t} petaDompet={petaDompet} petaKategori={petaKategori}>
            <div className="mt-1 text-right text-xs">
              {akanHapus === t.id ? (
                <span>
                  Hapus transaksi ini?{" "}
                  <button type="button" onClick={() => konfirmasiHapus(t.id)} className="font-semibold text-red-500">
                    Ya, hapus
                  </button>{" "}
                  <button type="button" onClick={() => setAkanHapus("")} className="text-gray-500">
                    Batal
                  </button>
                </span>
              ) : (
                <button type="button" onClick={() => setAkanHapus(t.id)} className="text-gray-400">
                  hapus
                </button>
              )}
            </div>
          </BarisTransaksi>
        ))}
      </ul>

      <div ref={penanda} className="py-3 text-center text-sm text-gray-500">
        {memuat ? "Memuat..." : adaLagi ? (
          <button type="button" onClick={muatLagi} className="text-blue-500">
            Muat lebih banyak
          </button>
        ) : baris.length > 0 ? "Sudah semua" : ""}
      </div>
    </main>
  );
}
