// File manifest PWA: supaya aplikasi bisa "Tambahkan ke layar utama" dan tampil seperti aplikasi.
export default function manifest() {
  return {
    name: "Dompet",
    short_name: "Dompet",
    description: "Pencatat keuangan pribadi",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#3b82f6",
    lang: "id",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
