// Tabel hanya menampilkan 4 baris terbaru; baris ini membuka/menutup baris yang lebih lama.
export const MAKS_BARIS = 4

export default function BarisLama({ jumlah, semua, setSemua, kolom }) {
  if (jumlah <= MAKS_BARIS) return null
  return (
    <tr className="border-t border-[var(--line)]">
      <td colSpan={kolom} className="px-2 py-1.5 text-center">
        <button
          type="button"
          onClick={() => setSemua(!semua)}
          className="text-[11px] font-medium text-[var(--muted)] underline underline-offset-2"
        >
          {semua ? 'Sembunyikan baris lama' : `Tampilkan ${jumlah - MAKS_BARIS} baris lama`}
        </button>
      </td>
    </tr>
  )
}
