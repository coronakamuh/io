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

- **2026-12-07 · Agen Gungsuju** (cetak bolak-balik): INDEX F4 dan INDEX2 F4 disiapkan untuk cetak dua sisi (balik sisi panjang, kertas A4 tegak). Satu blok dibagi rata jadi 6 halaman x 40 nomor lewat pemisah halaman manual (baris 42, 82, 122, 162, 202), jadi jumlah halaman per blok genap dan tiap blok selalu mulai di sisi depan lembar, tanpa halaman kosong. Margin kiri dan kanan disamakan 0,35" (sebelumnya 0,39" dan 0,31") supaya sisi depan dan belakang sejajar. Huruf, lebar kolom, tinggi baris, skala 100%, dan rata tengah tidak berubah. Hasil: tiap sheet 36 halaman = 18 lembar (PDF dan Excel). Pilihan bolak-balik tetap harus dipilih di dialog cetak (Print on both sides, Flip on long edge); tidak tersimpan di file. File berubah: `src/lib/excelExport.js`. Belum dicoba di Excel asli.
- **2026-12-07 · Agen Gungsuju**: sheet INDEX F4 dan INDEX2 F4 diubah dari Legal ke kertas A4 (saat ekspor; template tidak diubah). Ukuran huruf, lebar kolom, tinggi baris (15,6 pt), skala 100%, margin, dan rata tengah horizontal tidak berubah. Konsekuensinya satu blok jadi 5 halaman A4 (sebelumnya 4 halaman Legal), tiap sheet 30 halaman. Ekspor PDF: untuk sheet INDEX, pengecilan otomatis blok dimatikan (`tanpaPerkecil` di `src/lib/pdfSheet.js`) supaya huruf tidak mengecil; blok ditaruh di tengah halaman. Diuji: ukuran halaman 595x842 pt, 240 nama lengkap, ukuran huruf identik dengan versi Legal. Juga: judul kolom iuran di print folio (baris 2) diganti dari "Rp" jadi "10" (footer "Rp." tidak diubah). File berubah: `src/lib/excelExport.js`, `src/lib/pdfSheet.js`. Belum dicoba di Excel asli: kalau kolom paling kanan blok terpotong saat cetak A4 di Excel, margin kiri/kanan perlu dikecilkan sedikit.
- **2026-12-03 · Agen Gungsuju** (lanjutan): kolom nama di sheet print folio dilebarkan 1 huruf (15,14 jadi 16,14), berlaku untuk Excel dan PDF; batas nama yang otomatis diperkecil fontnya ikut disesuaikan (100 jadi 107 px). Diuji: tetap 1 halaman Legal. File berubah: `src/lib/excelExport.js`. Catatan: nama yang sangat panjang (misalnya 20 huruf) bisa terpotong di LibreOffice karena font penggantinya lebih lebar; belum dicoba di Excel asli.
- **2026-12-03 · Agen Gungsuju**: batas nama dinaikkan dari 224 ke 240. Print folio jadi 4 blok x 60 baris (baris data 3-62, footer 63-64, tinggi baris 14,4 pt, tetap 1 halaman Legal). INDEX dan INDEX2 diperluas dari baris 230 ke 242 (240 nomor, tinggi baris 15,6 pt, tetap 4 halaman Legal per blok). Ekspor diuji dengan 240 nama lewat LibreOffice. File berubah: `src/lib/excelExport.js` (template Excel tidak diubah, perluasan dilakukan saat ekspor). Belum dikerjakan: LOT tetap 252 kotak (cukup untuk 240); belum dicoba langsung di Excel asli.
- **2026-12-02 · Agen 2**: menambahkan bagian Jejak Agen ini. Tidak ada perubahan kode. Pekerjaan sebelumnya ada di riwayat commit.
