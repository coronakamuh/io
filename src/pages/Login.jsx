import { useState } from 'react'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { masuk } from '../lib/sesi.js'

export default function Login({ versi }) {
  const [nama, setNama] = useState('')
  const [sandi, setSandi] = useState('')
  const [lihat, setLihat] = useState(false)
  const [proses, setProses] = useState(false)
  const [galat, setGalat] = useState('')

  const kirim = async (e) => {
    e.preventDefault()
    if (!nama.trim() || !sandi) {
      setGalat('Isi nama pengguna dan kata sandi.')
      return
    }
    setProses(true)
    setGalat('')
    try {
      await masuk(nama, sandi)
    } catch (err) {
      const jaringan = /fetch|network/i.test(err?.message || '')
      setGalat(jaringan ? 'Tidak ada koneksi internet.' : 'Nama pengguna atau kata sandi salah.')
      setProses(false)
    }
  }

  const label = 'mb-1.5 ml-1 block text-xs font-medium text-[var(--muted)]'
  const isian = 'h-[46px] w-full rounded-[14px] px-3.5 text-sm text-[var(--text)] outline-none'

  return (
    <div className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6 py-10">
      <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" className="mx-auto mb-3.5 h-[84px] w-[84px] rounded-[22px] shadow-[var(--neo-out)]" />
      <h1 className="text-center text-[22px] font-bold text-[var(--text)]">Nurul Iman Musholla</h1>
      <p className="mb-7 mt-1 text-center text-[13px] text-[var(--muted)]">Masuk untuk melanjutkan</p>

      <form onSubmit={kirim} noValidate>
        {galat && (
          <div role="alert" className="mb-3.5 rounded-xl bg-[#fde8e8] px-3 py-2.5 text-xs text-[#991b1b]">
            {galat}
          </div>
        )}
        <label className={label} htmlFor="nama">Nama pengguna</label>
        <input
          id="nama"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          value={nama}
          onChange={(e) => setNama(e.target.value)}
          className={`${isian} mb-4`}
        />
        <label className={label} htmlFor="sandi">Kata sandi</label>
        <div className="relative mb-5">
          <input
            id="sandi"
            type={lihat ? 'text' : 'password'}
            autoComplete="current-password"
            value={sandi}
            onChange={(e) => setSandi(e.target.value)}
            className={`${isian} pr-12`}
          />
          <button
            type="button"
            onClick={() => setLihat((v) => !v)}
            aria-label={lihat ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
            className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center text-[var(--muted)]"
          >
            {lihat ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        <button
          type="submit"
          disabled={proses}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-[var(--navy)] text-[15px] font-bold text-white disabled:opacity-60"
        >
          {proses && <Loader2 size={16} className="animate-spin" />} Masuk
        </button>
      </form>
      <p className="mt-6 text-center text-[11px] text-[var(--muted)]">{versi}</p>
    </div>
  )
}
