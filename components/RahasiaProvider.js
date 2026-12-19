"use client";
import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { statusPin, bukaRahasia, kunciRahasia, perpanjangRahasia, perluKunci, pesanPin } from "../lib/rahasia";

// Penjaga mode "terbuka" untuk seluruh aplikasi. Tidak ada halaman atau menu khusus:
//  - Mengetuk avatar di Home 5 kali memunculkan kotak PIN (atau mengunci kalau sedang terbuka).
//  - Saat terbuka, dompet rahasia muncul di halaman biasa (Home, Transaksi, History, Dashboard).
//  - Saat aplikasi disembunyikan (pindah app, layar mati), tidak aktif ~4,5 menit, atau diketuk 5x lagi:
//    terkunci. Seluruh halaman dimuat ulang dari nol (key=versi) sehingga data rahasia langsung hilang.
const Konteks = createContext({ terbuka: false, alihkan: () => {}, kunciSemua: async () => {} });
export function useRahasia() {
  return useContext(Konteks);
}

const IDLE_MS = 270000; // 4,5 menit tanpa sentuhan => kunci

export default function RahasiaProvider({ children }) {
  const [terbuka, setTerbuka] = useState(false);
  const [versi, setVersi] = useState(0);
  const [mengunci, setMengunci] = useState(true); // true = sedang mengunci sisa sesi lama saat app dibuka
  const [dialog, setDialog] = useState(false);
  const [pin, setPin] = useState("");
  const [pesan, setPesan] = useState("");
  const [loading, setLoading] = useState(false);
  const terbukaRef = useRef(false);

  // Mengubah tampilan ke kondisi terkunci (data dimuat ulang tanpa dompet rahasia)
  const kunciTampilan = useCallback(() => {
    setDialog(false);
    setPin("");
    setPesan("");
    if (!terbukaRef.current) return;
    terbukaRef.current = false;
    setTerbuka(false);
    setVersi((v) => v + 1);
  }, []);

  // Aplikasi baru dibuka: kalau sesi lama belum pasti terkunci, kunci DULU baru tampilkan halaman
    useEffect(() => {
    if (!perluKunci()) {
      Promise.resolve().then(() => setMengunci(false)); // aman, tidak ada sesi sisa: boleh tampil
      return;
    }
    kunciRahasia().then(() => setMengunci(false)); // ada sisa sesi: kunci dulu baru tampil
  }, []);

  // Aplikasi disembunyikan (pindah app, layar mati, pindah tab) => kunci seketika
  useEffect(() => {
    function ubah() {
      if (document.visibilityState !== "hidden") return;
      if (terbukaRef.current || perluKunci()) {
        kunciTampilan();
        kunciRahasia();
      }
    }
    document.addEventListener("visibilitychange", ubah);
    return () => document.removeEventListener("visibilitychange", ubah);
  }, [kunciTampilan]);

  // Selama terbuka: aktivitas memperpanjang sesi; diam terlalu lama => kunci
  useEffect(() => {
    if (!terbuka) return;
    let timer;
    let terakhirPerpanjang = Date.now();
    function aktif() {
      clearTimeout(timer);
      timer = setTimeout(() => {
        kunciTampilan();
        kunciRahasia();
      }, IDLE_MS);
      const sekarang = Date.now();
      if (sekarang - terakhirPerpanjang >= 30000) {
        terakhirPerpanjang = sekarang;
        perpanjangRahasia().then((masih) => {
          if (!masih) kunciTampilan();
        });
      }
    }
    aktif();
    window.addEventListener("pointerdown", aktif);
    window.addEventListener("keydown", aktif);
    window.addEventListener("scroll", aktif, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", aktif);
      window.removeEventListener("keydown", aktif);
      window.removeEventListener("scroll", aktif);
    };
  }, [terbuka, kunciTampilan]);

  // Dipanggil gestur ketuk 5x: terbuka => kunci; terkunci => minta PIN (hanya kalau PIN sudah dibuat,
  // supaya orang iseng tidak melihat apa-apa)
  const alihkan = useCallback(async () => {
    if (terbukaRef.current) {
      kunciTampilan();
      kunciRahasia();
      return;
    }
    const s = await statusPin();
    if (!s.ada_pin) return;
    setPesan("");
    setPin("");
    setDialog(true);
  }, [kunciTampilan]);
    // Dipakai logout: kunci di database DULU (selagi masih login), baru reset tampilan
  const kunciSemua = useCallback(async () => {
    await kunciRahasia();
    kunciTampilan();
  }, [kunciTampilan]);

  async function kirimPin(e) {
    e.preventDefault();
    setLoading(true);
    const hasil = await bukaRahasia(pin);
    setLoading(false);
    setPin("");
    if (!hasil.ok) {
      setPesan(pesanPin(hasil));
      return;
    }
    terbukaRef.current = true;
    setDialog(false);
    setPesan("");
    setTerbuka(true);
    setVersi((v) => v + 1); // muat ulang halaman supaya dompet rahasia muncul
  }

  const nilai = useMemo(() => ({ terbuka, alihkan, kunciSemua }), [terbuka, alihkan, kunciSemua]);

  return (
    <Konteks.Provider value={nilai}>
      {mengunci ? null : <Fragment key={versi}>{children}</Fragment>}
      {dialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-6">
          <form onSubmit={kirimPin} className="w-full max-w-xs rounded-2xl bg-white p-4">
            <h2 className="mb-2 font-semibold">PIN</h2>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              autoFocus
              autoComplete="off"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
              className="mb-2 w-full rounded-lg border border-gray-300 p-2"
            />
            {pesan && <p className="mb-2 text-sm text-red-500">{pesan}</p>}
            <div className="flex gap-2">
              <button type="submit" disabled={loading || pin.length < 4} className="flex-1 rounded-lg bg-blue-500 py-2 font-semibold text-white disabled:opacity-50">
                {loading ? "..." : "OK"}
              </button>
              <button type="button" onClick={() => setDialog(false)} className="flex-1 rounded-lg bg-zinc-200 py-2">
                Batal
              </button>
            </div>
          </form>
        </div>
      )}
    </Konteks.Provider>
  );
}
