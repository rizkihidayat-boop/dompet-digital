// Kumpulan ikon garis sederhana (SVG). Pakai: <Ikon nama="home" className="h-5 w-5" />
const BENTUK = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  transaksi: "M7 7h13m0 0-3-3m3 3-3 3M17 17H4m0 0 3-3m-3 3 3 3",
  history: "M4 6h16M4 12h16M4 18h10",
  plus: "M12 5v14M5 12h14",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm7.4-3a7.4 7.4 0 0 0-.1-1l2-1.5-2-3.4-2.3 1a7 7 0 0 0-1.7-1L15 3h-4l-.3 2.6a7 7 0 0 0-1.7 1l-2.3-1-2 3.4 2 1.5a7.400 7.400 0 0 0 0 2l-2 1.500 2 3.400 2.300-1a7 7 0 0 0 1.700 1L11 21h4l.3-2.600a7 7 0 0 0 1.700-1l2.300 1 2-3.400-2-1.500c.1-.3.100-.6.100-1z",
  chart: "M5 20V10m7 10V4m7 16v-7",
  lock: "M7 11V8a5 5 0 0 1 10 0v3M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1z",
  tag: "M3 12V4h8l10 10-8 8z M7.500 8h.01",
  download: "M12 4v11m0 0-4-4m4 4 4-4M5 20h14",
  trash: "M5 7h14M10 7V4h4v3m-8 0 1 13h10l1-13",
  masuk: "M12 4v12m0 0-4-4m4 4 4-4M5 20h14",
  keluar: "M6 6h12l-1 11H7zM9 6a3 3 0 0 1 6 0",
  transfer: "M7 7h13m0 0-3-3m3 3-3 3M17 17H4m0 0 3-3m-3 3 3 3",
};

export default function Ikon({ nama, className = "h-5 w-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={BENTUK[nama]} />
    </svg>
  );
}
