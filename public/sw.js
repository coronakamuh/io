// Service worker minimal agar aplikasi bisa dipasang (installable). Tidak menyimpan cache,
// jadi isi selalu yang terbaru dari jaringan.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', () => {})
