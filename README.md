# Tagging Aset JTM

Aplikasi web untuk mencatat aset jaringan tegangan menengah di lapangan: titik GPS, pilihan ketuk, dan foto. Bisa dipakai tanpa sinyal setelah pernah dibuka. Hasilnya file Excel, KMZ, atau GPX.

Data dan foto hanya tersimpan di HP masing-masing petugas. Tidak ada data aset di repository ini.

## Mengaktifkan di GitHub Pages

1. Buat repository **Public**, sarannya bernama `tagging-aset-jtm`, lalu unggah semua isi folder ini ke halaman utama repository (bukan di dalam folder lain).
2. Buka **Settings > Pages**.
3. Di **Source**, pilih **Deploy from a branch**. Pilih branch **main** dan folder **/ (root)**, lalu **Save**.
4. Tunggu beberapa menit. Alamat aplikasinya `https://NAMA-AKUN.github.io/tagging-aset-jtm/`.

## Memperbarui aplikasi

1. Unggah file yang berubah ke repository.
2. Bila versi berasal dari suntingan sendiri, naikkan angka `app-v…` di baris kedua `sw.js` supaya HP mengambil versi baru.
3. Di HP, tutup lalu buka aplikasi dua kali.

## Mengubah daftar pilihan

Penyulang, konstruksi, kapasitas, dan jenis aset ada di bagian atas `app.js`.

## Isi

| File | Fungsi |
|---|---|
| `index.html` | Tampilan |
| `app.js` | Alur utama, peta, GPS, kamera, isian, data |
| `foto.js` | Penyimpanan dan pengecilan foto |
| `area.js` | Nama desa dari OpenStreetMap |
| `ekspor.js` | KMZ dan GPX |
| `xlsx.js` | Menulis dan membaca Excel |
| `sqlite.js` | Membaca proyek SW Maps (.swmz) |
| `sw.js` | Pemakaian tanpa sinyal |
| `manifest.webmanifest`, `icon*` | Pemasangan di HP |
| `_headers` | Hanya dipakai Netlify |

Peta © OpenStreetMap, citra satelit © Esri, pustaka peta Leaflet.
