"use client";
import { useEffect, useState } from "react";
import buatClient from "../lib/supabase";
import { ambilDompet } from "../lib/dompet";
import { ambilKategori, tambahKategori } from "../lib/kategori";
import { terjemahPesan } from "../lib/pesan";

const supabase = buatClient();

const JENIS = ["pengeluaran", "pemasukan", "transfer"];
const BARU = "__baru";

const kelasInput =
  "w-full rounded-lg border border-gray-300 p-2 dark:bg-gray-800 dark:text-white";

// Tanggal hari ini menurut jam perangkat (bukan UTC), format "YYYY-MM-DD"
function tanggalHariIni() {
  const sekarang = new Date();
  const tahun = sekarang.getFullYear();
  const bulan = String(sekarang.getMonth() + 1).padStart(2, "0");
  const hari = String(sekarang.getDate()).padStart(2, "0");
  return `${tahun}-${bulan}-${hari}`;
}

// Teks yang tampil di dropdown
function labelDompet(d) {
  return d.kepemilikan === "orang" ? `${d.nama} (punya orang)` : d.nama;
}

export default function FormTransaksi() {
  const [tanggal, setTanggal] = useState(tanggalHariIni);
  const [id, setId] = useState(() => crypto.randomUUID());
  const [mode, setMode] = useState("pengeluaran");
  const [jumlah, setJumlah] = useState("");
  const [dari_dompet, setDari_dompet] = useState("");
  const [ke_dompet, setKe_dompet] = useState("");
  const [kategori_id, setKategori_id] = useState("");
  const [daftarKategori, setDaftarKategori] = useState([]); // isi dropdown kategori
  const [namaKategoriBaru, setNamaKategoriBaru] = useState("");
  const [pesanKategori, setPesanKategori] = useState("");
  const [loadingKategori, setLoadingKategori] = useState(false);
  const [keterangan, setKeterangan] = useState("");
  const [biaya, setBiaya] = useState("");
  const [dompet, setDompet] = useState([]); // isi dropdown
  const [pesanError, setPesanError] = useState("");
  const [pesanSukses, setPesanSukses] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Dompet yang disembunyikan hanya ikut kalau mode terbuka (database yang menentukan)
    ambilDompet({ termasukRahasia: true }).then(setDompet);
    ambilKategori().then(setDaftarKategori);
  }, []);

  function gantiMode(jenisBaru) {
    setMode(jenisBaru);
    setPesanError("");
    setPesanSukses("");
  }

  // Kalau dompet asal dipilih sama dengan dompet tujuan, kosongkan tujuan
  function pilihDari(nilai) {
    setDari_dompet(nilai);
    if (nilai === ke_dompet) setKe_dompet("");
  }

  function gagal(pesan) {
    setPesanError(pesan);
    setLoading(false);
  }

  // Dipanggil tombol "Tambah" di bawah dropdown kategori
  async function simpanKategoriBaru() {
    setPesanKategori("");
    const nama = namaKategoriBaru.trim();
    if (!nama) {
      setPesanKategori("Nama kategori harus diisi");
      return;
    }
    setLoadingKategori(true);
    const { data, error } = await tambahKategori(nama);
    setLoadingKategori(false);

    if (error) {
      // 23505 = nama kategori aktif sudah dipakai
      if (error.code === "23505") {
        setPesanKategori("Kategori itu sudah ada");
      } else {
        setPesanKategori(terjemahPesan(error));
        console.error(error);
      }
      return;
    }
    // Berhasil: masukkan ke daftar, langsung pilih, kosongkan kolom nama
    setDaftarKategori((lama) => [...lama, data]);
    setKategori_id(data.id);
    setNamaKategoriBaru("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setPesanError("");
    setPesanSukses("");
    setLoading(true);

    // 1. Validasi
    const jumlahAngka = Number(jumlah);
    const biayaAngka = Number(biaya || 0);

    if (!Number.isInteger(jumlahAngka) || jumlahAngka <= 0) {
      return gagal("Jumlah harus bilangan bulat lebih dari 0");
    }
    if (!tanggal) return gagal("Tanggal harus diisi");

    if (mode === "pengeluaran") {
      if (!dari_dompet) return gagal("Pilih dompet asal");
      if (!kategori_id || kategori_id === BARU) return gagal("Pilih kategori");
    }
    if (mode === "pemasukan") {
      if (!ke_dompet) return gagal("Pilih dompet tujuan");
    }
    if (mode === "transfer") {
      if (!dari_dompet || !ke_dompet)
        return gagal("Pilih dompet asal dan tujuan");
      if (dari_dompet === ke_dompet)
        return gagal("Dompet asal dan tujuan tidak boleh sama");
      if (!Number.isInteger(biayaAngka) || biayaAngka < 0) {
        return gagal("Biaya harus bilangan bulat, minimal 0");
      }
    }

    // 2. Satu objek data: kolom yang selalu ada
    const data = {
      id,
      jenis: mode,
      jumlah: jumlahAngka,
      tanggal,
      keterangan: keterangan.trim() || null,
    };

    // 3. Kolom khusus per jenis (user_id diisi database otomatis)
    if (mode === "pengeluaran") {
      data.dari_dompet = dari_dompet;
      data.kategori_id = kategori_id;
    }
    if (mode === "pemasukan") {
      data.ke_dompet = ke_dompet;
    }
    if (mode === "transfer") {
      data.dari_dompet = dari_dompet;
      data.ke_dompet = ke_dompet;
      data.biaya = biayaAngka;
    }

    // 4. Satu insert, satu pengecekan error
    const { error } = await supabase.from("transaksi").insert(data);
    if (error) return gagal(terjemahPesan(error));

    // 5. Sukses: kosongkan form, id baru untuk transaksi berikutnya
    setJumlah("");
    setDari_dompet("");
    setKe_dompet("");
    setKategori_id("");
    setKeterangan("");
    setBiaya("");
    setTanggal(tanggalHariIni());
    setId(crypto.randomUUID());
    setPesanSukses("Transaksi tersimpan");
    setLoading(false);
  }

  // Dropdown tujuan transfer tidak boleh menampilkan dompet asal
  const opsiKe =
    mode === "transfer" ? dompet.filter((d) => d.id !== dari_dompet) : dompet;

  return (
    <>
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-3 w-full max-w-sm"
    >
      {/* Pilihan jenis. type="button" supaya tidak ikut mengirim form */}
      <div className="flex gap-2">
        {JENIS.map((j) => (
          <button
            key={j}
            type="button"
            onClick={() => gantiMode(j)}
            className={`flex-1 rounded-lg py-2 text-sm font-semibold capitalize ${
              mode === j
                ? "bg-blue-500 text-white"
                : "bg-zinc-100 text-gray-600 dark:bg-gray-800 dark:text-white"
            }`}
          >
            {j}
          </button>
        ))}
      </div>

      <label className="text-sm text-gray-600 dark:text-gray-300">
        Jumlah (Rp)
        <input
          type="number"
          inputMode="numeric"
          min="1"
          step="1"
          value={jumlah}
          onChange={(e) => setJumlah(e.target.value)}
          className={kelasInput}
        />
      </label>

      <label className="text-sm text-gray-600 dark:text-gray-300">
        Tanggal
        <input
          type="date"
          value={tanggal}
          onChange={(e) => setTanggal(e.target.value)}
          className={kelasInput}
          suppressHydrationWarning
        />
      </label>

      {(mode === "pengeluaran" || mode === "transfer") && (
        <label className="text-sm text-gray-600 dark:text-gray-300">
          Dari dompet
          <select
            value={dari_dompet}
            onChange={(e) => pilihDari(e.target.value)}
            className={kelasInput}
          >
            <option value="">Pilih dompet</option>
            {dompet.map((d) => (
              <option key={d.id} value={d.id}>
                {labelDompet(d)}
              </option>
            ))}
          </select>
        </label>
      )}

      {(mode === "pemasukan" || mode === "transfer") && (
        <label className="text-sm text-gray-600 dark:text-gray-300">
          Ke dompet
          <select
            value={ke_dompet}
            onChange={(e) => setKe_dompet(e.target.value)}
            className={kelasInput}
          >
            <option value="">Pilih dompet</option>
            {opsiKe.map((d) => (
              <option key={d.id} value={d.id}>
                {labelDompet(d)}
              </option>
            ))}
          </select>
        </label>
      )}

      {mode === "pengeluaran" && (
        <div className="flex flex-col gap-2">
          <label className="text-sm text-gray-600 dark:text-gray-300">
            Kategori
            <select
              value={kategori_id}
              onChange={(e) => setKategori_id(e.target.value)}
              className={kelasInput}
            >
              <option value="">Pilih kategori</option>
              {daftarKategori.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama}
                </option>
              ))}
              <option value={BARU}>+ Kategori baru</option>
            </select>
          </label>

          {daftarKategori.length === 0 && kategori_id !== BARU && (
            <p className="text-sm text-gray-500">
              Belum ada kategori. Pilih &quot;+ Kategori baru&quot; untuk
              membuat yang pertama.
            </p>
          )}

          {kategori_id === BARU && (
            <div className="flex flex-col gap-1">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Nama kategori baru"
                  value={namaKategoriBaru}
                  onChange={(e) => setNamaKategoriBaru(e.target.value)}
                  onKeyDown={(e) => {
                    // Enter di kolom ini hanya menambah kategori, bukan menyimpan transaksi
                    if (e.key === "Enter") {
                      e.preventDefault();
                      simpanKategoriBaru();
                    }
                  }}
                  className={kelasInput}
                />
                <button
                  type="button"
                  onClick={simpanKategoriBaru}
                  disabled={loadingKategori}
                  className="rounded-lg bg-blue-500 px-3 text-sm font-semibold text-white disabled:opacity-50"
                >
                  Tambah
                </button>
              </div>
              {pesanKategori && (
                <p className="text-sm text-red-500">{pesanKategori}</p>
              )}
            </div>
          )}
        </div>
      )}
      {mode === "transfer" && (
        <label className="text-sm text-gray-600 dark:text-gray-300">
          Biaya admin (Rp), boleh kosong
          <input
            type="number"
            inputMode="numeric"
            min="0"
            step="1"
            placeholder="0"
            value={biaya}
            onChange={(e) => setBiaya(e.target.value)}
            className={kelasInput}
          />
        </label>
      )}

      <label className="text-sm text-gray-600 dark:text-gray-300">
        Keterangan (opsional)
        <input
          type="text"
          value={keterangan}
          onChange={(e) => setKeterangan(e.target.value)}
          className={kelasInput}
        />
      </label>

      {pesanError && <p className="text-sm text-red-500">{pesanError}</p>}
      {pesanSukses && <p className="text-sm text-green-600">{pesanSukses}</p>}

      <button
        type="submit"
        disabled={loading}
        className="rounded-lg bg-blue-500 py-2 font-semibold text-white disabled:opacity-50"
      >
        {loading ? "Menyimpan..." : "Simpan"}
      </button>
    </form>
    </>
  );
}
