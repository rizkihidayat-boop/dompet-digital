"use client";
import { useEffect, useState } from "react";
import { statusPin, buatPin, ubahPin, resetPin, pesanPin } from "../lib/rahasia";

const kelasInput = "w-full rounded-lg border border-gray-300 p-2";
const kelasTombol = "w-full rounded-lg bg-blue-500 py-2 font-semibold text-white disabled:opacity-50";

// Bagian "PIN aplikasi" di halaman Pengaturan: buat, ubah, atau reset PIN (lewat password login).
export default function PengaturanPin() {
  const [ada, setAda] = useState(null); // null = memuat
  const [mode, setMode] = useState(""); // "" | "buat" | "ubah" | "lupa"
  const [pinLama, setPinLama] = useState("");
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const [pinUlang, setPinUlang] = useState("");
  const [pesanError, setPesanError] = useState("");
  const [pesanSukses, setPesanSukses] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    statusPin().then((s) => setAda(s.ada_pin));
  }, []);

  function tutup() {
    setMode("");
    setPinLama("");
    setPassword("");
    setPin("");
    setPinUlang("");
    setPesanError("");
  }

  async function kirim(e) {
    e.preventDefault();
    setPesanError("");
    setPesanSukses("");
    if (pin !== pinUlang) return setPesanError("PIN baru dan ulangannya tidak sama.");
    setLoading(true);
    let hasil;
    if (mode === "buat") hasil = await buatPin(pin);
    else if (mode === "ubah") hasil = await ubahPin(pinLama, pin);
    else hasil = await resetPin(password, pin);
    setLoading(false);
    if (!hasil.ok) {
      return setPesanError(
        mode === "lupa" && hasil.alasan === "salah" ? `Password salah. Sisa percobaan: ${hasil.sisa_percobaan}.` : pesanPin(hasil)
      );
    }
    if (mode === "buat") setAda(true);
    setPesanSukses(mode === "buat" ? "PIN dibuat." : "PIN diganti.");
    tutup();
  }

  const kolomPin = (nilai, ubah, label) => (
    <label className="block text-sm text-gray-600">
      {label}
      <input type="password" inputMode="numeric" maxLength={6} required value={nilai} onChange={(e) => ubah(e.target.value.replace(/\D/g, ""))} className={kelasInput} autoComplete="off" />
    </label>
  );

  if (ada === null) return null;

  return (
    <div className="border-b py-3">
      <p>PIN aplikasi</p>
      {pesanSukses && <p className="text-sm text-green-600">{pesanSukses}</p>}
      {mode === "" && (
        <div className="mt-1 flex gap-4 text-sm text-blue-500">
          {!ada && (
            <button type="button" onClick={() => setMode("buat")}>
              Buat PIN
            </button>
          )}
          {ada && (
            <>
              <button type="button" onClick={() => setMode("ubah")}>
                Ubah PIN
              </button>
              <button type="button" onClick={() => setMode("lupa")}>
                Lupa PIN
              </button>
            </>
          )}
        </div>
      )}
      {mode !== "" && (
        <form onSubmit={kirim} className="mt-2 flex flex-col gap-3">
          {mode === "ubah" && kolomPin(pinLama, setPinLama, "PIN lama")}
          {mode === "lupa" && (
            <label className="block text-sm text-gray-600">
              Password login
              <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className={kelasInput} />
            </label>
          )}
          {kolomPin(pin, setPin, "PIN baru (4-6 angka)")}
          {kolomPin(pinUlang, setPinUlang, "Ulangi PIN baru")}
          {pesanError && <p className="text-sm text-red-500">{pesanError}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={loading} className={kelasTombol}>
              {loading ? "Menyimpan..." : "Simpan"}
            </button>
            <button type="button" onClick={tutup} className="w-full rounded-lg bg-zinc-200 py-2">
              Batal
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
