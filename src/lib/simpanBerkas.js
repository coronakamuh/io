// Menyimpan/membagikan berkas hasil unduhan.
// Di browser: unduhan biasa. Di APK (Capacitor): WebView Android tidak menangani unduhan blob,
// jadi berkas ditulis ke cache lalu dibuka lewat menu Bagikan (bisa disimpan ke Berkas, WhatsApp, dll).
export async function simpanBerkas(blob, namaFile) {
  const cap = typeof window !== 'undefined' ? window.Capacitor : null
  const berkas = cap?.Plugins?.Filesystem
  const bagikan = cap?.Plugins?.Share
  if (cap?.isNativePlatform?.() && berkas && bagikan) {
    const data = await new Promise((ok, gagal) => {
      const r = new FileReader()
      r.onload = () => ok(String(r.result).split(',')[1])
      r.onerror = () => gagal(r.error)
      r.readAsDataURL(blob)
    })
    const hasil = await berkas.writeFile({ path: namaFile, data, directory: 'CACHE' })
    await bagikan.share({ title: namaFile, url: hasil.uri, dialogTitle: 'Simpan atau bagikan' })
    return
  }
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = href
  a.download = namaFile
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 5000)
}
