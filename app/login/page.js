"use client";

import buatClient from "../../lib/supabase";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { terjemahPesan } from "../../lib/pesan";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nama, setNama] = useState("");
  const [mode, setMode] = useState("login");
  const [pesanError, setPesanError] = useState("");
  const [loading, setLoading] = useState(false);

  const router = useRouter();
  const supabase = buatClient();

  async function handleSubmit(e) {
    e.preventDefault();
    setPesanError("");
    setLoading(true);

    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) {
        setPesanError(terjemahPesan(error));
        setLoading(false);
        return;
      }
    } else {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { nama } },
      });
      if (error) {
        setPesanError(terjemahPesan(error));
        setLoading(false);
        return;
      }
    }
    setLoading(false);
    router.push("/");
  }
  function gantiMode() {
    setMode(mode == "login" ? "daftar" : "login");
  }
  return (
    <div className="p-4 pt-12">
      <h1 className="text-2xl font-bold mb-6">
        {mode === "login" ? "Masuk Aplikasi" : "Buat Akun"}
      </h1>
      <form onSubmit={handleSubmit}>
        <div className="mb-3">
          <label className="block text-sm mb-1">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full border px-3 py-2 rounded"
            placeholder="nama@email.com"
          />
        </div>
        <div className="mb-3">
          <label className="block text-sm mb-1">Password</label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border px-3 py-2 rounded"
            placeholder="******"
          />
        </div>

        {mode === "daftar" && (
          <div className="mb-3">
            <label className="block text-sm mb-1">Nama Lengkap</label>
            <input
              type="text"
              required
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              className="w-full border px-3 py-2 rounded"
              placeholder="Nama Lengkap"
            />
          </div>
        )}
        {pesanError && (
          <p className="text-red-500 text-sm mb-3">{pesanError}</p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full text-white bg-blue-500 py-2 rounded disabled:opacity-50"
        >
          {loading ? "Tunggu..." : mode === "login" ? "Masuk" : "Daftar"}
        </button>
      </form>

      <button
        type="button"
        onClick={gantiMode}
        className="w-full text-sm  "
      >
        <span>
          {mode === "login" ? "Belum punya akun? " : "Sudah punya akun? "}
        </span>
        <span className="text-blue-500">
          {mode === "login" ? "Daftar" : "Masuk"}
        </span>
      </button>
    </div>
  );
}
