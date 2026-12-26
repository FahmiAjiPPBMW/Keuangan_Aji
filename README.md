# DOMPETKU — Personal Finance PWA

Aplikasi pencatatan pemasukan dan pengeluaran pribadi. Frontend di-host melalui GitHub Pages, backend menggunakan Google Apps Script, dan data disimpan pada Google Spreadsheet.

## Fitur
- Input, edit, dan hapus transaksi.
- Kategori pemasukan dan pengeluaran.
- Rekap harian, mingguan, dan bulanan.
- Grafik pemasukan/pengeluaran harian dan kategori pengeluaran.
- Dashboard ringkasan saldo dan transaksi terbaru.
- PWA: dapat dipasang ke layar utama dan memiliki cache tampilan dasar.

## A. Siapkan database Google Spreadsheet
1. Buat Google Spreadsheet baru, misalnya `Database DOMPETKU`.
2. Buka **Extensions > Apps Script**.
3. Hapus kode awal lalu salin isi `Code.gs` dari folder ini.
4. Simpan.
5. Pilih fungsi `setup` lalu klik **Run**. Berikan izin yang diminta.
6. Kembali ke spreadsheet. Pastikan ada sheet `Transaksi` dan `Kategori`.
7. Di Apps Script buka **Project Settings > Script Properties > Add script property**:
   - Property: `API_KEY`
   - Value: buat string acak panjang, misalnya gabungan huruf dan angka yang tidak mudah ditebak. Simpan baik-baik.
8. Atur zona waktu project ke `Asia/Jakarta` melalui Project Settings.

## B. Deploy backend Apps Script
1. Klik **Deploy > New deployment**.
2. Pilih jenis **Web app**.
3. Execute as: **Me**.
4. Who has access: **Anyone**.
5. Klik Deploy dan salin URL yang berakhiran `/exec`.
6. Jangan bagikan URL deployment dan API key. Endpoint ini memakai akses berbasis secret key untuk pemakaian pribadi. Orang yang memperoleh keduanya dapat membaca/mengubah data.

> Catatan keamanan: karena frontend GitHub Pages bersifat publik, API key yang ditaruh di `config.js` dapat dilihat pengunjung situs. Gunakan repositori privat tidak menghilangkan risiko jika situs Pages tetap publik. Untuk data keuangan yang benar-benar sensitif atau aplikasi multi-pengguna, gunakan autentikasi server-side yang sesungguhnya (misalnya Firebase/Supabase Auth atau backend dengan OAuth), bukan secret di frontend.

## C. Hubungkan frontend
1. Buka `config.js`.
2. Ganti `API_URL` dengan URL Web App `/exec`.
3. Ganti `API_KEY` dengan nilai Script Property `API_KEY`.
4. Simpan.

Contoh:
```js
window.APP_CONFIG = {
  API_URL: "https://script.google.com/macros/s/DEPLOYMENT_ID/exec",
  API_KEY: "secret-yang-sama-dengan-script-properties"
};
```

## D. Deploy ke GitHub Pages
1. Buat repository GitHub baru, misalnya `dompetku`.
2. Upload seluruh isi folder ini ke root repository (bukan folder zip).
3. Buka **Settings > Pages**.
4. Pada **Build and deployment**, pilih **Deploy from a branch**.
5. Branch: `main`, folder: `/ (root)`, lalu Save.
6. Tunggu proses selesai. Situs akan tersedia pada URL GitHub Pages yang ditampilkan GitHub.
7. Buka URL tersebut melalui HTTPS di HP. Pilih **Add to Home Screen / Install app** dari browser.

## E. Penggunaan
- Menu **Tabel Input** untuk menambah, mengedit, dan menghapus transaksi.
- Menu **Rekap** menyediakan rentang harian, mingguan, dan bulanan.
- Menu **Grafik** menampilkan perbandingan harian dan kategori pengeluaran.
- Menu **Dashboard** menampilkan ringkasan bulanan dan transaksi terbaru. Saldo dihitung otomatis dari total pemasukan dikurangi total pengeluaran.

## Struktur spreadsheet
### Transaksi
`ID | Tanggal | Jenis | Kategori | Keterangan | Nominal | Metode | Dibuat Pada | Diubah Pada`

### Kategori
`Jenis | Nama Kategori`

Kategori bisa ditambah langsung pada sheet `Kategori`, dengan jenis persis `Pemasukan` atau `Pengeluaran`.

## Batasan versi awal
- Versi awal ini untuk satu pemilik/pengguna.
- PWA menyimpan aset tampilan untuk akses offline, tetapi perubahan transaksi membutuhkan koneksi internet.
- Data utama tetap berada di Google Spreadsheet.
- Grafik dan rekap dihitung dari data transaksi yang berhasil dimuat.
- API memakai JSONP GET agar sederhana dan menghindari preflight CORS; jangan masukkan catatan yang sangat pribadi ke kolom keterangan.


### Logo aplikasi
Gambar dompet yang disediakan digunakan sebagai logo pada halaman utama, ilustrasi saldo dashboard, favicon/PWA app icon (192px dan 512px), dan disimpan di `assets/wallet-logo.webp`.


## Tampilan versi terbaru
- Antarmuka responsif dengan navigasi bawah di HP dan sidebar di desktop, terinspirasi dari referensi yang diberikan.
- 54 pilihan warna aksen, mode terang/gelap, dan preferensi tersimpan di browser.
- Logo dompet ilustrasi yang sudah dipasang sebelumnya tetap digunakan.
- Layar masuk meminta PIN lokal saat pertama kali dibuka, lalu PIN yang sama untuk membuka sesi berikutnya.

### Catatan penting tentang login
PIN ini adalah pengunci lokal di browser/perangkat, bukan akun server. PIN tidak melindungi endpoint Apps Script dan tidak membuat autentikasi multi-perangkat. Untuk keamanan data sungguhan, gunakan autentikasi Google/server-side dan jangan menganggap API key yang dikirim ke JavaScript sebagai rahasia. Jangan unggah API key pribadi ke repositori publik.
