import { useEffect, useState } from 'react'
import { supabase, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './supabase.js'

// Login memakai nama pengguna (tanpa email) lewat fungsi "login-username" yang sudah dipakai aplikasi lain
// di coronakamuh.github.io. Fungsi itu mengembalikan token sesi, lalu dipasang ke klien Supabase.
export async function masuk(nama, sandi) {
  let res
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/login-username`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify({ username: nama.trim(), password: sandi }),
    })
  } catch {
    throw new Error('Tidak ada koneksi internet.')
  }
  const isi = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(res.status === 429 ? isi.error || 'Terlalu banyak percobaan. Coba lagi nanti.' : 'Nama pengguna atau kata sandi salah.')
  }
  const { error } = await supabase.auth.setSession({ access_token: isi.access_token, refresh_token: isi.refresh_token })
  if (error) throw new Error('Login belum bisa diproses.')
}

export async function keluar() {
  await supabase.auth.signOut()
}

// undefined = masih memeriksa, null = belum masuk, objek = sudah masuk
export function useSesi() {
  const [sesi, setSesi] = useState(undefined)
  useEffect(() => {
    let batal = false
    supabase.auth.getSession().then(({ data }) => !batal && setSesi(data.session ?? null))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSesi(s ?? null))
    return () => {
      batal = true
      data.subscription.unsubscribe()
    }
  }, [])
  return sesi
}
