# Dompet-Q — Manajemen Keuangan Pribadi (PWA)

Frontend statis (GitHub Pages) + Google Apps Script (API) + Google Spreadsheet (database). Tanpa biaya server.

## Isi paket
- `index.html`, `manifest.json`, `sw.js`, `css/style.css`, `js/app.js`, `js/config.js`
- `google-apps-script/Code.gs` (seluruh backend)

## A. Siapkan database & backend (±10 menit)
1. Buat Google Spreadsheet kosong, namanya bebas (mis. "Dompet-Q DB").
2. Menu **Ekstensi → Apps Script**. Hapus isi default, tempel isi `Code.gs`, simpan.
3. Pilih fungsi **`setupDatabase`** → **Jalankan** → izinkan akses. 9 sheet, kategori bawaan, dan satu rekening "Dompet Tunai" dibuat otomatis.
4. (Disarankan) jalankan **`installTriggers`** untuk backup mingguan otomatis ke Google Drive.

## B. Login Google (OAuth Client ID)
1. Buka console.cloud.google.com → buat proyek → **APIs & Services → OAuth consent screen** (External, isi nama app & email).
2. **Credentials → Create credentials → OAuth client ID → Web application**.
3. Pada *Authorized JavaScript origins* isi `https://USERNAME.github.io` (dan `http://localhost:8080` bila ingin uji lokal).
4. Salin **Client ID**.
5. Di Apps Script: **Project Settings → Script properties**, tambahkan:
   - `CLIENT_ID` = Client ID tadi
   - `ALLOWED_EMAILS` = email Google Anda (beberapa email dipisah koma)
   - (opsional) `SPREADSHEET_ID` bila script tidak dibuat dari dalam spreadsheet.

## C. Deploy API
1. Apps Script → **Deploy → New deployment → Web app**.
2. *Execute as*: **Me**. *Who has access*: **Anyone** (akses data tetap dibatasi oleh token Google + daftar `ALLOWED_EMAILS`).
3. Salin URL yang berakhiran `/exec`.
4. Setiap mengubah `Code.gs`, buat **New deployment/versi baru** agar perubahan aktif.

## D. Deploy frontend ke GitHub Pages
1. Edit `js/config.js`: isi `API_URL` (URL /exec) dan `CLIENT_ID`. Keduanya publik, bukan rahasia.
2. Buat repository GitHub, unggah seluruh isi folder ini ke root (folder `google-apps-script/` boleh ikut).
3. **Settings → Pages → Deploy from branch → main / (root)**.
4. Buka `https://USERNAME.github.io/NAMA-REPO/` dan login.

## E. Pasang sebagai aplikasi
- Android/Chrome: menu ⋮ → **Instal aplikasi**.
- iOS/Safari: Bagikan → **Tambah ke Layar Utama**.
- Desktop Chrome/Edge: ikon instal di address bar.
- Saat Anda merilis versi baru, naikkan `V` di `sw.js` (mis. `dompetq-v2`) agar cache diperbarui.

## Cara kerja data & keamanan
- Saldo **tidak disimpan**: dihitung dari saldo awal rekening + transaksi + transfer. Edit/hapus transaksi otomatis menjaga saldo.
- Transfer disimpan di sheet `Transfers`, tidak masuk laporan pemasukan/pengeluaran. Biaya admin transfer mengurangi saldo rekening asal.
- Hapus = *soft delete* (`is_deleted`), seluruh perubahan tercatat di `AuditLogs`.
- Transaksi ganda dicegah dengan `client_request_id`. Semua penulisan memakai `LockService`.
- Backend memverifikasi **Google ID token** (audience + email terverifikasi + daftar email diizinkan). Tidak ada kunci rahasia di repo.
- Offline: transaksi masuk antrean perangkat dengan label jelas "belum tersinkron". Baru dianggap tersimpan setelah server menjawab sukses. Antrean tidak hilang saat aplikasi ditutup, tetapi akan hilang bila data situs dihapus dari browser sebelum sinkron.
- Sesi login Google berlaku sekitar 1 jam; setelah itu aplikasi meminta login ulang.

## Backup & pemulihan
- **Backup**: Lainnya → *Backup ke Google Drive* (salinan spreadsheet berstempel waktu) atau *JSON seluruh data*. Trigger mingguan dari `installTriggers`.
- **Pulihkan dari salinan Drive**: buka salinan backup → ambil ID-nya dari URL → di Script Properties isi `SPREADSHEET_ID` dengan ID itu (atau salin kode ke salinan tersebut dan deploy ulang) → perbarui `API_URL` bila deployment baru.
- **Pulihkan satu data**: sheet memakai soft delete; ubah `is_deleted` dari TRUE ke FALSE pada baris terkait.

## Checklist pengujian
- [ ] Login berhasil; email lain ditolak.
- [ ] Tambah/edit/hapus transaksi → saldo rekening berubah benar.
- [ ] Transfer → saldo asal berkurang (+biaya), tujuan bertambah, laporan pemasukan/pengeluaran tidak berubah.
- [ ] Kirim dua kali (klik cepat/offline lalu online) → tidak ada transaksi ganda.
- [ ] Anggaran 80% tampil kuning, >100% merah, ada peringatan di Beranda.
- [ ] Mode pesawat: banner offline, transaksi masuk antrean, sinkron saat online.
- [ ] Ekspor CSV terbuka di Excel dengan huruf benar.
- [ ] Rekening yang masih punya transaksi tidak bisa dihapus.
- [ ] Tampilan HP (navigasi bawah) dan desktop (sidebar).
- [ ] Install PWA di Android/iOS/desktop.
