"use client";
import { useEffect } from "react";

// Mendaftarkan service worker sekali saat aplikasi dibuka
export default function RegistrasiSW() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch((e) => console.error("SW gagal:", e));
    }
  }, []);
  return null;
}
