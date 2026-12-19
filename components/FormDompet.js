"use client";
import { useState } from "react";
import buatClient from "../lib/supabase";
import { terjemahPesan } from "../lib/pesan";
import { useRahasia } from "./RahasiaProvider";

const supabase = buatClient();  

export default function FormDompet({ onSelesai, onBatal }) {
  const { terbuka } = useRahasia(); // kotak "Rahasia" hanya muncul saat mode terbuka
  const [nama, setNama] = useState("");
  const [kepemilikan, setKepemilikan] = useState("pribadi");
  const [rahasia, setRahasia] = useState(false);
  const [saldoAwal, setSaldoAwal] = useState("0");
  const [pesanError, setPesanError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setPesanError("");
    setLoading(true);
    const { error } = await supabase.from("dompet").insert({
      nama: nama.trim(),
      kepemilikan,
      rahasia,
      saldo_awal: Number(saldoAwal),
    })
  if (error) {
        // 23505 = melanggar aturan unik (nama dompet aktif sudah dipakai)
        if (error.code === "23505") {
          setPesanError("Nama dompet sudah dipakai");
        } else {
          setPesanError(terjemahPesan(error));
          console.error(error);
        }
        setLoading(false);
        return;
      }
      setLoading(false);
      onSelesai();
  }
  
  

  return (
    <form onSubmit={handleSubmit} className="w-full border rounded p-4 mb-3">
      <div className="mb-3">
        <label className="block text-sm mb-1">Nama Dompet</label>
        <input type="text" required className="w-full border rounded px-3 py-2" value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Contoh BNI, Mandiri, Cash" />
      </div>
      <div className="mb-3">
        <label className="block text-sm mb-1">Kepemilikan</label>
        <select className="w-full border rounded px-3 py-2" value={kepemilikan} onChange={(e) => setKepemilikan(e.target.value)}>
          <option value="pribadi">Pribadi</option>
          <option value="orang">Punya orang lain</option>
        </select>
      </div>
      {terbuka && (
        <div className="mb-3">
          <label className="block text-sm mb-1">Rahasia</label>
          <input type="checkbox" checked={rahasia} onChange={(e) => setRahasia(e.target.checked)} />
        </div>
      )}
      <div className="mb-3">
        <label className="block text-sm mb-1">Saldo Awal</label>
        <input type="number" required step="1" min="0" className ="w-full border rounded px-3 py-2" value={saldoAwal} onChange={(e) => setSaldoAwal(e.target.value)} placeholder="0" />
      </div>
      {pesanError && <p className="text-red-500 mb-3">{pesanError}</p>}
      
      <button type="submit" disabled={loading} className="bg-blue-500 text-white px-2 py-2 rounded flex gap-1">
        {loading ? "Menyimpan..." : "Simpan"}
      </button>
      <button type="button" className="bg-blue-500 text-white px-2 py-2 rounded flex gap-1" onClick={onBatal}>
        Batal
      </button>
    </form>
  );
}