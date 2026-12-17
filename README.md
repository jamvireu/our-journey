# Our Wedding Journey — Panduan instalasi

Website planner tunangan dan pernikahan untuk dipakai bersama pasangan. Data disimpan online di Supabase; website di-host gratis melalui GitHub Pages.

## Isi fitur
- Login dan pendaftaran akun email/password
- Workspace bersama dengan kode undangan untuk pasangan
- Dashboard: total budget, realisasi, tabungan, jumlah tamu, progress checklist
- Budget planner, tabungan, vendor & pembayaran, checklist, daftar tamu, timeline, catatan/inspirasi
- Tambah, edit, dan hapus data

## A. Siapkan Supabase (database online)
1. Buka https://supabase.com/ lalu daftar / login.
2. Pilih **New project**, beri nama misalnya `our-wedding-journey`, buat database password, pilih region terdekat yang tersedia, lalu buat project.
3. Tunggu project selesai dibuat.
4. Buka **SQL Editor** > **New query**.
5. Buka file `schema.sql` dari folder project ini, salin seluruh isinya ke SQL Editor, lalu klik **Run**.
6. Buka **Project Settings** > **API** (atau API Keys).
7. Salin **Project URL** dan **anon/public key**. Jangan pernah gunakan `service_role` key di website.

## B. Hubungkan website ke Supabase
1. Buka file `app.js` dengan VS Code atau Notepad.
2. Di bagian paling atas, ganti:
   - `PASTE_SUPABASE_PROJECT_URL` dengan Project URL.
   - `PASTE_SUPABASE_ANON_KEY` dengan anon/public key.
3. Simpan file.

## C. Uji di laptop
Cara termudah:
1. Buka folder project.
2. Klik dua kali `index.html` untuk membuka di browser.
3. Jika browser membatasi file lokal, jalankan server lokal sederhana dari folder itu:
   - Install VS Code dan extension **Live Server**.
   - Klik kanan `index.html` > **Open with Live Server**.
4. Daftar akun dengan email dan password. Jika Supabase meminta konfirmasi email, buka email dan konfirmasi.
5. Login. Klik **Buat workspace baru**.
6. Klik **Undang pasangan**, salin kode.
7. Pasangan membuka website yang sama, membuat akun sendiri, lalu memasukkan kode undangan pada layar awal.
8. Kalian sekarang berbagi data pada workspace yang sama.

## D. Publikasikan gratis dengan GitHub Pages
1. Buat akun di https://github.com/ jika belum punya.
2. Klik **New repository**, beri nama `our-wedding-journey`, pilih **Public**, lalu Create repository.
3. Upload `index.html`, `style.css`, `app.js`, dan `schema.sql` (README boleh ikut). Jangan upload password database atau service_role key.
4. Buka **Settings** repository > **Pages**.
5. Pada **Build and deployment**, pilih **Deploy from a branch**.
6. Pilih branch `main`, folder `/ (root)`, lalu **Save**.
7. Tunggu beberapa menit. URL website akan muncul di halaman Pages, biasanya `https://USERNAME.github.io/our-wedding-journey/`.

## E. Catatan keamanan dan batasan versi awal
- Anon/public key memang digunakan di browser; keamanan data bergantung pada Row Level Security (RLS) yang dibuat oleh `schema.sql`.
- Jangan menonaktifkan RLS dan jangan menaruh `service_role` key di `app.js`.
- Bagikan kode workspace hanya kepada pasangan yang dipercaya.
- Untuk versi awal ini, workspace pertama dibuat oleh satu akun lalu pasangan bergabung dengan kode.
- Fitur ini belum memiliki unggah foto/struk, notifikasi otomatis, ekspor Excel/PDF, atau reset password dari dalam aplikasi. Fitur tersebut dapat ditambahkan berikutnya.
- Jika mengubah tabel atau policy, lakukan melalui SQL Editor Supabase.

## Troubleshooting
- **Setup Supabase diperlukan**: URL atau anon key belum ditempel di `app.js`.
- **Database belum siap**: jalankan seluruh `schema.sql` di SQL Editor.
- **Invalid login credentials**: pastikan email/password benar dan email sudah dikonfirmasi jika konfirmasi email aktif.
- **Kode undangan tidak ditemukan**: pastikan kode disalin lengkap tanpa spasi.
- **Tidak bisa membuat workspace**: pastikan schema berhasil dijalankan dan akun sudah login.

Selamat menyiapkan hari bahagia kalian ♡
