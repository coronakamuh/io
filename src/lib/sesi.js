import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'

const DOMAIN = '@nuruliman.app'

// Nama pengguna sederhana (misalnya "pengurus") dipetakan ke email internal.
export const emailDariNama = (nama) => `${nama.trim().toLowerCase()}${DOMAIN}`

export async function masuk(nama, sandi) {
  const { error } = await supabase.auth.signInWithPassword({ email: emailDariNama(nama), password: sandi })
  if (error) throw error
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
