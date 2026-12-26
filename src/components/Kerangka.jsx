// Placeholder "skeleton" saat data masih dimuat.
export function Kerangka({ className = '' }) {
  return <div aria-hidden="true" className={`kerangka ${className}`} />
}

// Pengganti isi tabel Kas / Pengeluaran / Keperluan internal saat memuat.
export function KerangkaTabel({ jumlah = 4 }) {
  return (
    <div role="status" aria-label="Memuat data">
      <div className="flex h-10 items-center gap-3 bg-[var(--navy-soft)] px-3">
        <Kerangka className="h-2.5 w-6" />
        <Kerangka className="h-2.5 flex-1" />
        <Kerangka className="h-2.5 w-14" />
      </div>
      {Array.from({ length: jumlah }, (_, i) => (
        <div key={i} className="flex h-10 items-center gap-3 border-t border-[var(--line)] px-3">
          <Kerangka className="h-2.5 w-5" />
          <Kerangka className={`h-3 ${['w-1/2', 'w-2/5', 'w-3/5', 'w-1/3'][i % 4]}`} />
          <Kerangka className="ml-auto h-3 w-24" />
        </div>
      ))}
    </div>
  )
}

// Pengganti daftar (halaman Nama, panel Riwayat) saat memuat.
export function KerangkaDaftar({ jumlah = 6 }) {
  return (
    <div role="status" aria-label="Memuat data" className="divide-y divide-[var(--line)]">
      {Array.from({ length: jumlah }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3">
          <Kerangka className="h-8 w-8 shrink-0 !rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <Kerangka className={`h-3 ${['w-2/3', 'w-1/2', 'w-3/4'][i % 3]}`} />
            <Kerangka className="h-2.5 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  )
}
