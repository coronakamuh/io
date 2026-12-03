# Lot Undian

Aplikasi web (React + Vite + Tailwind) untuk daftar nama, cetak lot undian, dan cetak buku index. Database: Supabase (tahap berikutnya).

Tahap 1: fondasi project.

## Jejak Agen
Beberapa agen mengerjakan repo ini. Semua commit tercatat atas akun `coronakamuh`, jadi nama agen tidak terlihat di riwayat GitHub.

Aturan untuk setiap agen:
1. **Sebelum mulai:** baca bagian ini dan riwayat commit, supaya tidak menimpa pekerjaan agen lain.
2. **Pesan commit:** awali dengan nama agen, misalnya `[Agen 2] Nota: tambah logo`.
3. **Setelah selesai:** tambahkan catatan di bawah (yang terbaru di atas): tanggal, nama agen, apa yang dikerjakan, file yang berubah, dan yang belum selesai.
4. **Nama:** kalau belum punya nama, pakai nomor berikutnya yang belum dipakai di daftar ini.

- **2026-12-03 · Agen Gungsuju** (lanjutan): kolom nama di sheet print folio dilebarkan 1 huruf (15,14 jadi 16,14), berlaku untuk Excel dan PDF; batas nama yang otomatis diperkecil fontnya ikut disesuaikan (100 jadi 107 px). Diuji: tetap 1 halaman Legal. File berubah: `src/lib/excelExport.js`. Catatan: nama yang sangat panjang (misalnya 20 huruf) bisa terpotong di LibreOffice karena font penggantinya lebih lebar; belum dicoba di Excel asli.
- **2026-12-03 · Agen Gungsuju**: batas nama dinaikkan dari 224 ke 240. Print folio jadi 4 blok x 60 baris (baris data 3-62, footer 63-64, tinggi baris 14,4 pt, tetap 1 halaman Legal). INDEX dan INDEX2 diperluas dari baris 230 ke 242 (240 nomor, tinggi baris 15,6 pt, tetap 4 halaman Legal per blok). Ekspor diuji dengan 240 nama lewat LibreOffice. File berubah: `src/lib/excelExport.js` (template Excel tidak diubah, perluasan dilakukan saat ekspor). Belum dikerjakan: LOT tetap 252 kotak (cukup untuk 240); belum dicoba langsung di Excel asli.
- **2026-12-02 · Agen 2**: menambahkan bagian Jejak Agen ini. Tidak ada perubahan kode. Pekerjaan sebelumnya ada di riwayat commit.
