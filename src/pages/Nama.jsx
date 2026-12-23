import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ClipboardList, Plus, Trash2, Check, X, Search, Loader2, ArrowUp, ArrowDown, MoveRight, Undo2, Redo2, Cloud } from 'lucide-react'
import EmptyState from '../components/EmptyState.jsx'
import { ambilNama, tambahBanyak, ubahNama, hapusNama, hapusBanyak, simpanUrutan, pesanError } from '../lib/namaApi.js'
import { geser, pindahKe, beriUrutan } from '../lib/urutan.js'
import { posisiGrup, buatGrup, lepasGrup, idGrupBaru } from '../lib/grup.js'
import { MAKS_NAMA } from '../lib/excelExport.js'
import { tulisRiwayat } from '../lib/riwayatApi.js'

const rapikan = (s) => s.replace(/\s+/g, ' ').trim().toUpperCase()

const kartu = 'rounded-2xl border border-[var(--line)] bg-[var(--card)] shadow-sm'
const input =
  'w-full rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5 text-sm text-[var(--text)] outline-none focus:border-[var(--navy)]'
const aksi =
  'flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 py-1.5 text-sm text-[var(--text)] hover:bg-[var(--navy-soft)] disabled:opacity-50'
const tombolIkon =
  'rounded-lg p-2 text-[var(--muted)] hover:bg-[var(--navy-soft)] hover:text-[var(--text)] disabled:opacity-50'

// Lingkaran tipis berwarna di sekeliling nama yang satu grup (tiap grup warnanya beda dengan tetangganya).
function gayaGrup(g) {
  if (!g) return undefined
  const garis = `2px solid ${g.warna}`
  return {
    borderLeft: garis,
    borderRight: garis,
    borderTop: g.awal ? garis : undefined,
    borderBottom: g.akhir ? garis : undefined,
    borderRadius: `${g.awal ? 10 : 0}px ${g.awal ? 10 : 0}px ${g.akhir ? 10 : 0}px ${g.akhir ? 10 : 0}px`,
  }
}

export default function Nama() {
  const [daftar, setDaftar] = useState([])
  const [memuat, setMemuat] = useState(true)
  const [gagal, setGagal] = useState('')
  const [pesan, setPesan] = useState('')
  const [baru, setBaru] = useState('')
  const [posisi, setPosisi] = useState('akhir') // 'akhir' | 'nomor'
  const [diNomor, setDiNomor] = useState('')
  const [konfirmasi, setKonfirmasi] = useState(null) // { judul, isi, jalankan }
  const [menyimpan, setMenyimpan] = useState(false)
  const [cari, setCari] = useState('')
  const [editId, setEditId] = useState(null)
  const [editNilai, setEditNilai] = useState('')
  const [pilih, setPilih] = useState(() => new Set())
  const [keNomor, setKeNomor] = useState('')
  const [riwayat, setRiwayat] = useState([]) // untuk Urungkan
  const [maju, setMaju] = useState([]) // untuk Ulangi
  const [fokus, setFokus] = useState(null)
  const [status, setStatus] = useState('') // '', 'menyimpan', 'tersimpan', 'gagal'
  const daftarRef = useRef([])
  const serverRef = useRef([]) // keadaan terakhir yang diketahui ada di database
  const timerRef = useRef(null)
  const sedangSimpan = useRef(false)
  const perluLagi = useRef(false)
  daftarRef.current = daftar

  const muat = async () => {
    setMemuat(true)
    setGagal('')
    try {
      const data = await ambilNama()
      serverRef.current = data
      daftarRef.current = data
      setDaftar(data)
      setRiwayat([])
      setMaju([])
    } catch (e) {
      setGagal(pesanError(e))
    } finally {
      setMemuat(false)
    }
  }

  useEffect(() => {
    muat()
  }, [])

  const tampil = useMemo(() => {
    const q = cari.trim().toLowerCase()
    return q ? daftar.filter((d) => d.nama.toLowerCase().includes(q)) : daftar
  }, [daftar, cari])

  // Setelah menggeser, gulirkan layar agar baris yang digeser tetap terlihat di tengah.
  useEffect(() => {
    if (!fokus) return
    const t = requestAnimationFrame(() => {
      document.getElementById(`nama-${fokus.id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    })
    return () => cancelAnimationFrame(t)
  }, [fokus])

  const tulisLog = (entri) => tulisRiwayat(entri)

  const ringkasBeda = (dari, ke) => {
    const idKe = new Map(ke.map((d) => [d.id, d]))
    const idDari = new Map(dari.map((d) => [d.id, d]))
    const bagian = []
    const hilang = dari.filter((d) => !idKe.has(d.id)).map((d) => d.nama)
    const muncul = ke.filter((d) => !idDari.has(d.id)).map((d) => d.nama)
    const ganti = ke.filter((d) => idDari.has(d.id) && idDari.get(d.id).nama !== d.nama).map((d) => `${idDari.get(d.id).nama} → ${d.nama}`)
    if (muncul.length) bagian.push(`nama ditambah: ${muncul.slice(0, 5).join(', ')}${muncul.length > 5 ? ` (+${muncul.length - 5})` : ''}`)
    if (hilang.length) bagian.push(`nama dibuang: ${hilang.slice(0, 5).join(', ')}${hilang.length > 5 ? ` (+${hilang.length - 5})` : ''}`)
    if (ganti.length) bagian.push(`nama diganti: ${ganti.slice(0, 3).join('; ')}`)
    const gantiGrup = ke.filter((d) => idDari.has(d.id) && (idDari.get(d.id).grup ?? null) !== (d.grup ?? null)).length
    if (gantiGrup) bagian.push(`grup ${gantiGrup} nama diubah`)
    if (!bagian.length) bagian.push('urutan nama dikembalikan')
    return bagian.join(' | ')
  }

  const catat = () => {
    setRiwayat((r) => [...r.slice(-49), daftarRef.current])
    setMaju([])
  }

  const setLokal = (list) => {
    daftarRef.current = list
    setDaftar(list)
  }

  // Samakan database dengan daftar terbaru (hapus yang hilang, simpan yang baru/berubah).
  const sinkron = async (target) => {
    const server = new Map(serverRef.current.map((d) => [d.id, d]))
    const idTarget = new Set(target.map((d) => d.id))
    const hapusIds = [...server.keys()].filter((id) => !idTarget.has(id))
    const simpan = target.filter((d) => {
      const x = server.get(d.id)
      return !x || x.nama !== d.nama || x.urutan !== d.urutan || (x.grup ?? null) !== (d.grup ?? null)
    })
    if (hapusIds.length) await hapusBanyak(hapusIds)
    if (simpan.length) await simpanUrutan(simpan)
    serverRef.current = target
  }

  const simpanSekarang = useCallback(async () => {
    if (sedangSimpan.current) {
      perluLagi.current = true
      return
    }
    sedangSimpan.current = true
    setStatus('menyimpan')
    try {
      do {
        perluLagi.current = false
        await sinkron(daftarRef.current)
      } while (perluLagi.current)
      setStatus('tersimpan')
    } catch (err) {
      setStatus('gagal')
      setPesan(pesanError(err))
    } finally {
      sedangSimpan.current = false
    }
  }, [])

  const jadwalkanSimpan = () => {
    clearTimeout(timerRef.current)
    setStatus('menyimpan')
    timerRef.current = setTimeout(() => {
      timerRef.current = null
      simpanSekarang()
    }, 400)
  }

  // Jangan kehilangan perubahan yang belum sempat tersimpan saat pindah halaman.
  useEffect(
    () => () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
        simpanSekarang()
      }
    },
    [simpanSekarang],
  )

  // Pecah teks tempelan (satu nama per baris, atau dipisah koma/titik koma), rapikan, buang yang kembar.
  const urai = (teks) => {
    const ada = new Set(daftarRef.current.map((d) => d.nama.trim().toLowerCase()))
    const baruList = []
    const lewat = []
    for (const mentah of teks.split(/[\n;,]+/)) {
      const nama = rapikan(mentah)
      if (!nama) continue
      const k = nama.toLowerCase()
      if (ada.has(k)) lewat.push(nama)
      else {
        ada.add(k)
        baruList.push(nama)
      }
    }
    return { baruList, lewat }
  }

  const tambah = async (e) => {
    e.preventDefault()
    const { baruList, lewat } = urai(baru)
    if (menyimpan) return
    if (baruList.length === 0) {
      setPesan(lewat.length ? `Sudah ada di daftar: ${lewat.join(', ')}.` : '')
      return
    }
    setMenyimpan(true)
    setPesan('')
    try {
      const awal = daftarRef.current.reduce((m, d) => Math.max(m, d.urutan), 0)
      const items = await tambahBanyak(baruList.map((nama, i) => ({ nama, urutan: awal + i + 1 })))
      catat()
      serverRef.current = [...serverRef.current, ...items]
      let list = [...daftarRef.current, ...items]
      const nomor = Math.round(Number(diNomor))
      if (posisi === 'nomor' && Number.isFinite(nomor) && nomor >= 1 && nomor <= daftarRef.current.length) {
        list = beriUrutan(pindahKe(list, new Set(items.map((d) => d.id)), nomor))
        jadwalkanSimpan()
      }
      setLokal(list)
      tulisLog(
        items.map((it) => ({ aksi: 'tambah', nama: it.nama, nomor: list.findIndex((d) => d.id === it.id) + 1, keterangan: 'nama ditambahkan' })),
      )
      setFokus({ id: items[0].id, n: Date.now() })
      setBaru('')
      if (lewat.length) setPesan(`${items.length} nama ditambah. Dilewati karena sudah ada: ${lewat.join(', ')}.`)
    } catch (err) {
      setPesan(pesanError(err))
    } finally {
      setMenyimpan(false)
    }
  }

  const simpanEdit = async (id) => {
    const nama = rapikan(editNilai)
    if (!nama || menyimpan) return
    setMenyimpan(true)
    setPesan('')
    try {
      const lama = daftarRef.current.find((x) => x.id === id)
      const item = await ubahNama(id, nama)
      if (lama && lama.nama !== item.nama) {
        tulisLog([{ aksi: 'ubah', nama: item.nama, nomor: daftarRef.current.findIndex((x) => x.id === id) + 1, keterangan: `diubah dari "${lama.nama}" menjadi "${item.nama}"` }])
      }
      catat()
      serverRef.current = serverRef.current.map((x) => (x.id === id ? { ...x, nama: item.nama } : x))
      setLokal(daftarRef.current.map((x) => (x.id === id ? { ...x, nama: item.nama } : x)))
      setEditId(null)
    } catch (err) {
      setPesan(pesanError(err))
    } finally {
      setMenyimpan(false)
    }
  }

  const terapkanUrutan = (baruList, awal = true) => {
    const bernomor = beriUrutan(baruList)
    const sama = bernomor.every((d, i) => d.id === daftarRef.current[i]?.id)
    if (sama) return
    setPesan('')
    const lamaPos = new Map(daftarRef.current.map((d, i) => [d.id, i + 1]))
    const dipindah = bernomor
      .filter((d) => pilih.has(d.id) && lamaPos.get(d.id) !== d.urutan)
      .map((d) => ({ aksi: 'pindah', nama: d.nama, nomor: d.urutan, keterangan: `dipindah dari nomor ${lamaPos.get(d.id)} ke nomor ${d.urutan}` }))
    tulisLog(dipindah)
    catat()
    setLokal(bernomor)
    jadwalkanSimpan()
    const terpilih = bernomor.filter((d) => pilih.has(d.id))
    const target = awal ? terpilih[0] : terpilih[terpilih.length - 1]
    if (target) setFokus({ id: target.id, n: Date.now() })
  }

  // Grup / Lepas grup untuk nama yang dipilih. Kalau semua yang dipilih sudah bergrup, tombolnya menjadi "Lepas grup".
  const semuaBergrup = () => {
    const t = daftarRef.current.filter((d) => pilih.has(d.id))
    return t.length > 0 && t.every((d) => d.grup)
  }
  const kerjakanGrup = () => {
    const lepas = semuaBergrup()
    const terpilih = daftarRef.current.filter((d) => pilih.has(d.id))
    if (!lepas && terpilih.length < 1) return
    const idBaru = idGrupBaru()
    const baru = beriUrutan(lepas ? lepasGrup(daftarRef.current, pilih) : buatGrup(daftarRef.current, pilih, idBaru))
    setPesan('')
    tulisLog(
      baru
        .map((d, i) => ({ d, no: i + 1 }))
        .filter(({ d }) => pilih.has(d.id))
        .map(({ d, no }) => ({ aksi: 'ubah', nama: d.nama, nomor: no, keterangan: lepas ? 'dikeluarkan dari grup' : 'dimasukkan ke grup' })),
    )
    catat()
    setLokal(baru)
    jadwalkanSimpan()
    const awal = baru.find((d) => pilih.has(d.id))
    if (awal) setFokus({ id: awal.id, n: Date.now() })
  }

  const pulihkan = (target) => {
    setLokal(target)
    const ada = new Set(target.map((d) => d.id))
    setPilih((p) => new Set([...p].filter((id) => ada.has(id))))
    setEditId(null)
    setPesan('')
    jadwalkanSimpan()
  }

  const urungkan = () => {
    if (riwayat.length === 0) return
    const prev = riwayat[riwayat.length - 1]
    tulisLog([{ aksi: 'urungkan', keterangan: ringkasBeda(daftarRef.current, prev) }])
    setRiwayat((r) => r.slice(0, -1))
    setMaju((m) => [...m, daftarRef.current])
    pulihkan(prev)
  }

  const ulangi = () => {
    if (maju.length === 0) return
    const next = maju[maju.length - 1]
    tulisLog([{ aksi: 'ulangi', keterangan: ringkasBeda(daftarRef.current, next) }])
    setMaju((m) => m.slice(0, -1))
    setRiwayat((r) => [...r, daftarRef.current])
    pulihkan(next)
  }

  // Ctrl/Cmd+Z = urungkan, Ctrl+Y atau Ctrl+Shift+Z = ulangi (bukan saat mengetik).
  useEffect(() => {
    const onKey = (e) => {
      const el = e.target
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return
      if (e.key === 'Escape') setKonfirmasi(null)
      if (!(e.ctrlKey || e.metaKey)) return
      const k = e.key.toLowerCase()
      if (k === 'z' && !e.shiftKey) {
        e.preventDefault()
        urungkan()
      } else if (k === 'y' || (k === 'z' && e.shiftKey)) {
        e.preventDefault()
        ulangi()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const alihkan = (id) =>
    setPilih((p) => {
      const n = new Set(p)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })

  const pilihSemuaTampil = () =>
    setPilih((p) => {
      const semuaDipilih = tampil.length > 0 && tampil.every((d) => p.has(d.id))
      const n = new Set(p)
      tampil.forEach((d) => (semuaDipilih ? n.delete(d.id) : n.add(d.id)))
      return n
    })

  const pindahNomor = (e) => {
    e.preventDefault()
    const nomor = Number(keNomor)
    if (!Number.isFinite(nomor) || nomor < 1) return
    terapkanUrutan(pindahKe(daftarRef.current, pilih, nomor), true)
    setKeNomor('')
  }

  const hapus = (item) =>
    setKonfirmasi({ judul: 'Hapus nama?', isi: `"${item.nama}" akan dihapus dari daftar.`, jalankan: () => prosesHapus(item) })

  const prosesHapus = async (item) => {
    setPesan('')
    try {
      await hapusNama(item.id)
      tulisLog([{ aksi: 'hapus', nama: item.nama, nomor: daftarRef.current.findIndex((x) => x.id === item.id) + 1, keterangan: 'nama dihapus' }])
      catat()
      serverRef.current = serverRef.current.filter((x) => x.id !== item.id)
      setLokal(daftarRef.current.filter((x) => x.id !== item.id))
      setPilih((p) => {
        const n = new Set(p)
        n.delete(item.id)
        return n
      })
    } catch (err) {
      setPesan(pesanError(err))
    }
  }

  const hapusTerpilih = () => {
    const ids = daftarRef.current.filter((d) => pilih.has(d.id)).map((d) => d.id)
    if (ids.length === 0) return
    setKonfirmasi({ judul: `Hapus ${ids.length} nama?`, isi: 'Semua nama yang dipilih akan dihapus dari daftar.', jalankan: () => prosesHapusBanyak(ids) })
  }

  const prosesHapusBanyak = async (ids) => {
    setPesan('')
    try {
      await hapusBanyak(ids)
      tulisLog(
        daftarRef.current
          .map((d, i) => ({ d, no: i + 1 }))
          .filter(({ d }) => ids.includes(d.id))
          .map(({ d, no }) => ({ aksi: 'hapus', nama: d.nama, nomor: no, keterangan: 'nama dihapus' })),
      )
      catat()
      const hapusSet = new Set(ids)
      serverRef.current = serverRef.current.filter((x) => !hapusSet.has(x.id))
      setLokal(beriUrutan(daftarRef.current.filter((x) => !hapusSet.has(x.id))))
      setPilih(new Set())
      setEditId(null)
      jadwalkanSimpan()
    } catch (err) {
      setPesan(pesanError(err))
    }
  }

  const infoStatus =
    status === 'menyimpan' ? (
      <span className="flex items-center gap-1 text-xs text-[var(--muted)]">
        <Loader2 size={12} className="animate-spin" /> Menyimpan…
      </span>
    ) : status === 'tersimpan' ? (
      <span className="flex items-center gap-1 text-xs text-[var(--muted)]">
        <Cloud size={12} /> Tersimpan
      </span>
    ) : status === 'gagal' ? (
      <button type="button" onClick={simpanSekarang} className="text-xs text-red-600 hover:underline dark:text-red-400">
        Gagal menyimpan, coba lagi
      </button>
    ) : null

  const petaGrup = useMemo(() => posisiGrup(daftar), [daftar])
  const jumlahBaru = urai(baru).baruList.length
  const kelebihan = daftar.length > MAKS_NAMA

  return (
    <div className={pilih.size > 0 ? 'pb-28' : 'pb-6'}>
      <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--card)]">
        <div className="mx-auto flex max-w-5xl items-center gap-2 px-3 py-2.5 sm:px-6">
          <div className="min-w-0 flex-1 leading-tight">
            <h1 className="truncate text-lg font-bold text-[var(--text)]">Nama</h1>
            <p className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
              {daftar.length} nama {infoStatus}
            </p>
          </div>
          <button type="button" onClick={urungkan} disabled={riwayat.length === 0} className={tombolIkon} title="Urungkan (Ctrl+Z)" aria-label="Urungkan">
            <Undo2 size={20} />
          </button>
          <button type="button" onClick={ulangi} disabled={maju.length === 0} className={tombolIkon} title="Ulangi (Ctrl+Y)" aria-label="Ulangi">
            <Redo2 size={20} />
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-3 pt-3 sm:px-6">
        {kelebihan && (
          <p role="alert" className="mb-3 rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
            {`File Excel hanya mendukung sampai ${MAKS_NAMA} nama (sekarang ${daftar.length}). Hapus beberapa nama dulu.`}
          </p>
        )}

        <form onSubmit={tambah} className="mb-3">
          <div className="flex items-start gap-2">
            <textarea
              className={`${input} min-h-11 resize-y`}
              rows={1}
              value={baru}
              onChange={(e) => setBaru(e.target.value)}
              placeholder="Tambah nama (tempel banyak: satu per baris atau pisah koma)"
              aria-label="Nama baru"
            />
            <button
              type="submit"
              disabled={jumlahBaru === 0 || menyimpan}
              aria-label={jumlahBaru > 1 ? `Tambah ${jumlahBaru} nama` : 'Tambah nama'}
              title={jumlahBaru > 1 ? `Tambah ${jumlahBaru} nama` : 'Tambah nama'}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--navy)] text-[var(--on-navy)] disabled:opacity-50"
            >
              {menyimpan ? <Loader2 size={18} className="animate-spin" /> : <Plus size={20} />}
            </button>
          </div>
          {jumlahBaru > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-xs text-[var(--muted)]">{jumlahBaru} nama baru, posisi:</span>
              <select
                value={posisi}
                onChange={(e) => setPosisi(e.target.value)}
                aria-label="Posisi nama baru"
                className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-2.5 py-2 text-sm text-[var(--text)] outline-none focus:border-[var(--navy)]"
              >
                <option value="akhir">Di akhir daftar</option>
                <option value="nomor">Mulai di nomor…</option>
              </select>
              {posisi === 'nomor' && (
                <input
                  type="number"
                  min={1}
                  max={daftar.length}
                  value={diNomor}
                  onChange={(e) => setDiNomor(e.target.value)}
                  placeholder="No."
                  aria-label="Mulai di nomor"
                  className="w-20 rounded-xl border border-[var(--line)] bg-[var(--card)] px-2.5 py-2 text-sm text-[var(--text)] outline-none focus:border-[var(--navy)]"
                />
              )}
            </div>
          )}
        </form>

        {pesan && (
          <p role="alert" className="mb-3 rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
            {pesan}
          </p>
        )}

        {memuat ? (
          <div className={`${kartu} flex items-center justify-center gap-2 py-14 text-sm text-[var(--muted)]`}>
            <Loader2 size={18} className="animate-spin" /> Memuat daftar nama…
          </div>
        ) : gagal ? (
          <div className={`${kartu} px-6 py-12 text-center`}>
            <p className="text-sm text-[var(--text)]">{gagal}</p>
            <button
              type="button"
              onClick={muat}
              className="mt-3 rounded-xl border border-[var(--line)] px-4 py-2 text-sm text-[var(--text)] hover:bg-[var(--navy-soft)]"
            >
              Coba lagi
            </button>
          </div>
        ) : daftar.length === 0 ? (
          <EmptyState ikon={ClipboardList} judul="Belum ada data nama" keterangan="Tambahkan nama lewat kolom di atas." />
        ) : (
          <section className={kartu}>
            <div className="flex items-center gap-2 border-b border-[var(--line)] p-2.5">
              <div className="relative min-w-0 flex-1">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                <input
                  className={`${input} py-2 pl-9`}
                  value={cari}
                  onChange={(e) => setCari(e.target.value)}
                  placeholder="Cari nama"
                  aria-label="Cari nama"
                />
              </div>
              <button type="button" onClick={pilihSemuaTampil} className="shrink-0 px-1 text-sm text-[var(--navy)] hover:underline">
                {tampil.length > 0 && tampil.every((d) => pilih.has(d.id)) ? 'Lepas semua' : 'Pilih semua'}
              </button>
            </div>

            {pilih.size > 0 && (
              <div className="fixed inset-x-2 bottom-2 z-20 mx-auto flex max-w-2xl flex-wrap items-center gap-x-2 gap-y-1.5 rounded-2xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5 text-sm shadow-xl">
                <span className="mr-1 font-medium text-[var(--navy)]">{pilih.size} dipilih</span>
                <button type="button" onClick={() => terapkanUrutan(geser(daftarRef.current, pilih, -1), true)} className={aksi}>
                  <ArrowUp size={14} /> Naik
                </button>
                <button type="button" onClick={() => terapkanUrutan(geser(daftarRef.current, pilih, 1), false)} className={aksi}>
                  <ArrowDown size={14} /> Turun
                </button>
                <button
                  type="button"
                  onClick={kerjakanGrup}
                 
                  title={semuaBergrup() ? 'Keluarkan nama yang dipilih dari grupnya' : 'Kelompokkan nama yang dipilih (boleh 1 nama)'}
                  className={`${aksi} border-[var(--navy)] font-medium text-[var(--navy)]`}
                >
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray={semuaBergrup() ? '2.2 2' : undefined} aria-hidden="true">
                    <rect x="1.5" y="2.5" width="13" height="11" rx="3" />
                    <path d="M5 6.5h6M5 9.5h6" strokeDasharray="none" />
                  </svg>
                  {semuaBergrup() ? 'Lepas grup' : 'Grup'}
                </button>
                <form onSubmit={pindahNomor} className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={daftar.length}
                    value={keNomor}
                    onChange={(e) => setKeNomor(e.target.value)}
                    placeholder="Ke nomor"
                    aria-label="Pindah ke nomor"
                    className="w-24 rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 py-1.5 text-sm text-[var(--text)] outline-none focus:border-[var(--navy)]"
                  />
                  <button type="submit" disabled={!keNomor} className={aksi}>
                    <MoveRight size={14} /> Pindah
                  </button>
                </form>
                <button
                  type="button"
                  onClick={hapusTerpilih}
                  className={`${aksi} ml-auto text-red-600 dark:text-red-400`}
                >
                  <Trash2 size={14} /> Hapus
                </button>
                <button type="button" onClick={() => setPilih(new Set())} className={aksi}>
                  Batal pilih
                </button>
              </div>
            )}

            {tampil.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-[var(--muted)]">Tidak ada nama yang cocok.</p>
            ) : (
              <ul
                className="grid grid-flow-col grid-cols-2 [grid-template-rows:repeat(var(--b2),auto)] sm:grid-cols-3 sm:[grid-template-rows:repeat(var(--b3),auto)]"
                style={{ '--b2': Math.ceil(tampil.length / 2), '--b3': Math.ceil(tampil.length / 3) }}
              >
                {tampil.map((d, ix) => {
                  const b2 = Math.ceil(tampil.length / 2), b3 = Math.ceil(tampil.length / 3)
                  const zebra = (ix % b2) % 2 ? 'max-sm:bg-black/[0.045] ' : ''
                  const zebra3 = (ix % b3) % 2 ? 'sm:bg-black/[0.045] ' : ''
                  const no = daftar.indexOf(d) + 1
                  return editId === d.id ? (
                    <li key={d.id} id={`nama-${d.id}`} className="border-b border-[var(--line)] bg-[var(--navy-soft)] px-2 py-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className="w-7 shrink-0 text-right text-xs tabular-nums text-[var(--muted)]">{no}</span>
                        <input
                          className={`${input} min-w-0 py-1.5`}
                          value={editNilai}
                          autoFocus
                          onChange={(e) => setEditNilai(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') simpanEdit(d.id)
                            if (e.key === 'Escape') setEditId(null)
                          }}
                          aria-label={`Ubah nama nomor ${no}`}
                        />
                      </div>
                      <div className="mt-1 flex justify-end gap-1">
                        <button type="button" className={tombolIkon} onClick={() => simpanEdit(d.id)} aria-label="Simpan">
                          <Check size={18} />
                        </button>
                        <button type="button" className={tombolIkon} onClick={() => hapus(d)} aria-label={`Hapus ${d.nama}`}>
                          <Trash2 size={18} />
                        </button>
                        <button type="button" className={tombolIkon} onClick={() => setEditId(null)} aria-label="Batal">
                          <X size={18} />
                        </button>
                      </div>
                    </li>
                  ) : (
                    <li
                      key={d.id}
                      id={`nama-${d.id}`}
                      className={'scroll-mt-16 flex items-center border-b border-[var(--line)] ' + (pilih.has(d.id) ? 'bg-[var(--navy-soft)]' : zebra + zebra3)}
                      style={gayaGrup(petaGrup.get(d.id))}
                    >
                      <label className="flex shrink-0 cursor-pointer items-center gap-1 py-1.5 pl-2 pr-1" title="Pilih untuk digeser">
                        <input
                          type="checkbox"
                          checked={pilih.has(d.id)}
                          onChange={() => alihkan(d.id)}
                          aria-label={`Pilih ${d.nama}`}
                          className="h-4 w-4 shrink-0 accent-[var(--navy)]"
                        />
                        <span className="w-7 text-right text-xs tabular-nums text-[var(--muted)]">{no}</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setEditId(d.id)
                          setEditNilai(d.nama)
                        }}
                        className="min-w-0 flex-1 truncate py-1.5 pl-1 pr-2 text-left text-[13px] text-[var(--text)] hover:underline"
                        title="Ketuk untuk ubah atau hapus"
                      >
                        {d.nama}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )}
      </div>

      {konfirmasi && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={konfirmasi.judul}>
          <div className="absolute inset-0 bg-black/40" onClick={() => setKonfirmasi(null)} />
          <div className="relative w-full max-w-sm rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-xl">
            <h2 className="text-base font-semibold text-[var(--text)]">{konfirmasi.judul}</h2>
            <p className="mt-1.5 text-sm text-[var(--muted)]">{konfirmasi.isi}</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" autoFocus onClick={() => setKonfirmasi(null)} className={aksi}>
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  const f = konfirmasi.jalankan
                  setKonfirmasi(null)
                  f()
                }}
                className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
