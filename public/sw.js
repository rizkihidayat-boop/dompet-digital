// Service worker minimal: syarat agar aplikasi bisa di-install sebagai PWA.
// Sengaja TIDAK menyimpan cache apa pun, supaya data keuangan tidak pernah basi.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {
  // tanpa respondWith: browser menangani request seperti biasa (langsung ke jaringan)
});
