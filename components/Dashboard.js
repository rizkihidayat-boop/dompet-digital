"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ambilDashboard, periodeSebelumnya, HITUNG_BIAYA_ADMIN } from "../lib/dashboard";
import { ambilSatuDompet } from "../lib/dompet";
import {
  rupiah, bulanIni, rentangBulan, geserBulan, namaBulanPanjang,
  tanggalHariIni, tanggalPendek, labelBulan, jumlahHari,
} from "../lib/format";
import { terjemahPesan } from "../lib/pesan";

const kelasInput = "w-full rounded-lg border border-gray-300 p-2 text-sm dark:bg-gray-800 dark:text-white";

function Kotak({ judul, nilai, warna = "", kecil = false }) {
  return (
    <div className="rounded-lg bg-zinc-100 p-2 dark:bg-gray-800">
      <p className="text-xs text-gray-500">{judul}</p>
      <p className={`font-bold ${kecil ? "text-sm" : "text-base"} ${warna}`}>{nilai}</p>
    </div>
  );
}

// Grafik 12 bulan: dua batang per bulan (hijau pemasukan, merah pengeluaran)
function GrafikBulanan({ data }) {
  const maks = Math.max(1, ...data.flatMap((b) => [b.pemasukan, b.pengeluaran]));
  const lebar = 28;
  const tinggi = 120;
  return (
    <div className="overflow-x-auto">
      <svg width={data.length * lebar} height={tinggi + 18} role="img" aria-label="Grafik pemasukan dan pengeluaran 12 bulan">
        {data.map((b, i) => {
          const x = i * lebar;
          const hMasuk = (b.pemasukan / maks) * tinggi;
          const hKeluar = (b.pengeluaran / maks) * tinggi;
          return (
            <g key={b.bulan}>
              <rect x={x + 3} y={tinggi - hMasuk} width={10} height={hMasuk} fill="#16a34a" />
              <rect x={x + 14} y={tinggi - hKeluar} width={10} height={hKeluar} fill="#ef4444" />
              <text x={x + lebar / 2} y={tinggi + 12} fontSize="8" textAnchor="middle" fill="#6b7280">
                {labelBulan(b.bulan).split(" ")[0]}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function Dashboard() {
  const params = useSearchParams();
  const router = useRouter();
  const dompetId = params.get("dompet") || "";

  const [mode, setMode] = useState("bulan"); // bulan | rentang
  const [bulan, setBulan] = useState(bulanIni);
  const [dariBebas, setDariBebas] = useState(() => rentangBulan(bulanIni()).dari);
  const [sampaiBebas, setSampaiBebas] = useState(tanggalHariIni);
  const [data, setData] = useState(null);
  const [infoDompet, setInfoDompet] = useState(null);
  const [pesanError, setPesanError] = useState("");
  const [memuat, setMemuat] = useState(true);

  // Periode yang sedang dilihat
  const periode = mode === "bulan" ? rentangBulan(bulan) : { dari: dariBebas, sampai: sampaiBebas };
  const valid = periode.dari && periode.sampai && periode.dari <= periode.sampai;

  // Judul: nama dompet (kalau ?dompet=...). Dompet yang tidak terlihat (mis. sudah terkunci) => kembali ke Home.
  useEffect(() => {
    if (!dompetId) return;
    ambilSatuDompet(dompetId).then((d) => {
      if (!d) {
        router.replace("/");
        return;
      }
      setInfoDompet(d);
    });
  }, [dompetId, router]);

  useEffect(() => {
    if (!valid) return;
    let batal = false;
    const pembanding = periodeSebelumnya(periode.dari, periode.sampai, mode === "bulan", bulan);
    ambilDashboard({ dari: periode.dari, sampai: periode.sampai, dompetId, pembanding })
      .then((hasil) => {
        if (batal) return;
        setData(hasil);
        setPesanError("");
        setMemuat(false);
      })
      .catch((error) => {
        if (batal) return;
        setPesanError(terjemahPesan(error));
        setMemuat(false);
      });
    return () => {
      batal = true;
    };
  }, [periode.dari, periode.sampai, dompetId, mode, bulan, valid]);

  const judul = !dompetId ? "Semua Dompet" : infoDompet ? infoDompet.nama : "Dompet";
  const r = data?.ringkasan;
  const lalu = data?.sebelumnya;

  // Perbandingan pengeluaran dengan periode sebelumnya
  let teksBanding = "";
  if (r && lalu) {
    if (lalu.pengeluaran === 0) teksBanding = "Periode sebelumnya tidak ada pengeluaran.";
    else {
      const persen = Math.round(((r.pengeluaran - lalu.pengeluaran) / lalu.pengeluaran) * 100);
      teksBanding = `${persen >= 0 ? "Naik" : "Turun"} ${Math.abs(persen)}% dari periode sebelumnya (${rupiah(lalu.pengeluaran)}).`;
    }
  }

  // Rata-rata per hari dan perkiraan sampai akhir bulan: hanya untuk bulan berjalan
  const bulanBerjalan = mode === "bulan" && bulan === bulanIni();
  let rata = 0;
  let perkiraan = 0;
  if (r && bulanBerjalan) {
    const hariBerjalan = Number(tanggalHariIni().slice(8, 10));
    const hariBulan = jumlahHari(periode.dari, periode.sampai);
    rata = Math.round(r.pengeluaran / hariBerjalan);
    perkiraan = rata * hariBulan;
  } else if (r && valid) {
    rata = Math.round(r.pengeluaran / jumlahHari(periode.dari, periode.sampai));
  }

  const totalKategori = data ? data.kategori.reduce((t, k) => t + k.total, 0) : 0;

  return (
    <main className="px-4 pb-4">
      <div className="flex items-center justify-between py-3">
        <h1 className="font-semibold">Dashboard · {judul}</h1>
        <Link href="/" className="text-sm text-blue-500">
          Kembali
        </Link>
      </div>


      {/* Filter periode */}
      <div className="mb-3 flex gap-2 text-sm">
        {["bulan", "rentang"].map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`flex-1 rounded-lg py-1 font-semibold capitalize ${mode === m ? "bg-blue-500 text-white" : "bg-zinc-100 text-gray-600 dark:bg-gray-800 dark:text-white"}`}
          >
            {m === "bulan" ? "Per bulan" : "Rentang tanggal"}
          </button>
        ))}
      </div>
      {mode === "bulan" ? (
        <div className="mb-3 flex items-center justify-between">
          <button type="button" onClick={() => setBulan(geserBulan(bulan, -1))} className="px-3 text-lg text-blue-500" aria-label="Bulan sebelumnya">
            ‹
          </button>
          <span className="font-semibold">{namaBulanPanjang(bulan)}</span>
          <button type="button" onClick={() => setBulan(geserBulan(bulan, 1))} className="px-3 text-lg text-blue-500" aria-label="Bulan berikutnya">
            ›
          </button>
        </div>
      ) : (
        <div className="mb-3 flex gap-2">
          <input type="date" value={dariBebas} onChange={(e) => setDariBebas(e.target.value)} className={kelasInput} />
          <input type="date" value={sampaiBebas} onChange={(e) => setSampaiBebas(e.target.value)} className={kelasInput} />
        </div>
      )}
      {!valid && <p className="mb-2 text-sm text-red-500">Tanggal awal harus sebelum tanggal akhir.</p>}
      {pesanError && <p className="mb-2 text-sm text-red-500">{pesanError}</p>}
      {memuat && valid && <p className="text-sm text-gray-500">Memuat...</p>}

      {r && valid && (
        <>
          <div className="mb-3 grid grid-cols-2 gap-2">
            <Kotak judul="Pemasukan" nilai={rupiah(r.pemasukan)} warna="text-green-600" />
            <Kotak judul="Pengeluaran" nilai={rupiah(r.pengeluaran)} warna="text-red-500" />
            <Kotak judul="Selisih" nilai={rupiah(r.selisih)} warna={r.selisih >= 0 ? "text-green-600" : "text-red-500"} />
            <Kotak judul="Rata-rata pengeluaran / hari" nilai={rupiah(rata)} />
            {dompetId && (
              <>
                <Kotak judul="Transfer masuk" nilai={rupiah(r.transferMasuk)} kecil />
                <Kotak judul="Transfer keluar" nilai={rupiah(r.transferKeluar)} kecil />
              </>
            )}
          </div>
          {r.biayaAdmin > 0 && (
            <p className="mb-2 text-xs text-gray-500">
              {HITUNG_BIAYA_ADMIN ? "Pengeluaran sudah termasuk" : "Belum termasuk"} biaya admin transfer {rupiah(r.biayaAdmin)}.
            </p>
          )}
          {teksBanding && <p className="mb-2 text-sm">{teksBanding}</p>}
          {bulanBerjalan && (
            <p className="mb-3 text-sm">
              Perkiraan pengeluaran sampai akhir bulan: <b>{rupiah(perkiraan)}</b>
            </p>
          )}

          <h2 className="mb-1 mt-4 text-sm font-semibold">Pengeluaran per kategori</h2>
          {data.kategori.length === 0 && <p className="text-sm text-gray-500">Tidak ada pengeluaran pada periode ini.</p>}
          <ul className="flex flex-col gap-2">
            {data.kategori.map((k) => {
              const persen = totalKategori ? Math.round((k.total / totalKategori) * 100) : 0;
              return (
                <li key={k.kategori_id} className="text-sm">
                  <div className="flex justify-between">
                    <span>{k.nama}</span>
                    <span>
                      {rupiah(k.total)} · {persen}%
                    </span>
                  </div>
                  <div className="h-2 rounded bg-zinc-200 dark:bg-gray-700">
                    <div className="h-2 rounded bg-blue-500" style={{ width: `${persen}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>

          <h2 className="mb-1 mt-4 text-sm font-semibold">5 pengeluaran terbesar</h2>
          {data.terbesar.length === 0 && <p className="text-sm text-gray-500">Belum ada.</p>}
          <ul className="divide-y text-sm dark:divide-gray-700">
            {data.terbesar.map((t) => (
              <li key={t.id} className="flex justify-between py-1">
                <span className="min-w-0 truncate">
                  {t.kategori || "Pengeluaran"}
                  <span className="text-xs text-gray-500"> · {tanggalPendek(t.tanggal)}{t.keterangan ? ` · ${t.keterangan}` : ""}</span>
                </span>
                <span className="whitespace-nowrap font-semibold text-red-500">{rupiah(t.jumlah)}</span>
              </li>
            ))}
          </ul>

          <h2 className="mb-1 mt-4 text-sm font-semibold">12 bulan terakhir</h2>
          <GrafikBulanan data={data.bulanan} />
          <p className="mt-1 text-xs text-gray-500">
            <span className="text-green-600">■</span> pemasukan <span className="ml-2 text-red-500">■</span> pengeluaran
          </p>
        </>
      )}
    </main>
  );
}
