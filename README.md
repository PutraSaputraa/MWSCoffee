# MWS Coffee

Website profil dan pemesanan kafe. Pengunjung memilih menu, mengisi nama serta nomor HP, transfer ke rekening kafe, lalu mengunggah bukti tanpa perlu login. Halaman **Pesanan Saya** menampilkan status dan nota PDF dari sesi tamu pemesan.

## Jalankan secara lokal

Gunakan Node.js 20 mulai versi 20.19, atau Node.js 22.12 ke atas.

Salin `.env.example` ke `.env.local` dan isi `VITE_FIREBASE_API_KEY` dengan kunci web dari proyek Firebase. Kunci web perlu mengizinkan origin yang digunakan untuk menjalankan Vite.

    npm ci
    npm run dev

Vite menampilkan alamat situs lokal. Panel admin dapat dibuka langsung di `/admin`. Gunakan Firebase Emulator untuk mencoba transaksi lokal. Build statis dapat diperiksa dengan Vite preview.

    npm run build
    npm run preview

## Deploy di Netlify

Hubungkan repo GitHub MWSCoffee ke Netlify dan pilih branch `main`. File `netlify.toml` mengatur build React dan bundling fungsi pada `netlify/functions`.

Atur `VITE_FIREBASE_API_KEY` sebagai variabel build di Netlify. Kunci web ikut dikirim ke browser, sehingga batas penggunaan kunci dikelola di Google Cloud dan akses data diatur oleh Firestore Rules.

Functions menyiapkan kunci sesi tamu di penyimpanan privat Netlify Blobs saat sesi valid pertama dibuat. Simpan penyimpanan `mwscoffee-runtime` selama pesanan lama masih perlu diakses. Terbitkan aturan dan indeks Firestore sebelum mengarahkan trafik ke versi baru.

## Pengaturan admin

1. Buka rute `/admin` langsung dan masuk dengan username `MWSCoffee` atau email akun admin. Untuk pengaturan kata sandi lewat email, isi email admin, klik **Atur kata sandi**, lalu ikuti tautan yang dikirim Firebase.
2. Buka **Rekening transfer** dan simpan rekening yang akan menerima pembayaran. Panel ini juga menerima unggahan QRIS statis yang opsional.
3. Buka **Menu** untuk menambah produk, mengubah nama, harga, foto, kategori, atau urutan tampil. Tekan **Nonaktifkan** saat produk habis. Katalog menandainya sebagai **Tidak tersedia** dan tombol pesan dinonaktifkan.
4. Buka **Pesanan**, lihat foto bukti, dan cocokkan nominal serta dana yang masuk. Setelah cocok, tekan **Dana sudah masuk**, lalu **Tandai siap diambil** ketika pesanan selesai. Cocokkan kode nota atau nomor HP sebelum menandai pesanan sudah diserahkan.

QR demo tersedia sebagai referensi di pengaturan admin. Checkout menampilkan QRIS yang sudah lolos pemeriksaan format, diaktifkan oleh admin, dan masih terhubung dengan rekening aktif. Staf tetap mencocokkan bukti dengan dana yang masuk.

Admin dapat mengunggah foto dari perangkat, memilih foto bawaan, atau menyimpan URL HTTPS. Untuk menambah staf, buat akun Email/Password di Firebase Authentication dan tambahkan dokumen `admins/{uid}` di Firestore dengan field Boolean `allowed` bernilai `true`. Hanya operator proyek Firebase yang dapat memberikan akses admin.

Dashboard menghitung laporan di server dengan waktu Asia/Jakarta. Pendapatan bersih berasal dari pesanan terverifikasi yang masuk dalam periode penciptaan pesanan. Pesanan batal, pending, dan ditolak dikecualikan, dan refund dikurangi jika datanya tersedia. Staf memeriksa bukti dan mengelola pembatalan dari detail pesanan.

## Firebase

- Authentication memakai Anonymous untuk sesi pembeli serta Email/Password untuk admin.
- Netlify Functions memakai token Firebase pemilik sesi atau admin, lalu memvalidasi akses melalui Firestore Rules. Pengunjung mendapat cookie HttpOnly dan SameSite, dengan atribut Secure pada HTTPS.
- Local Storage menyimpan keranjang, draf checkout non-sensitif, referensi pesanan, dan preferensi. Data status diambil dari Firestore, dengan sinyal perubahan real-time untuk memuat ulang data. Pemulihan di perangkat lain memerlukan verifikasi nomor HP melalui layanan OTP.
- Checkout memvalidasi harga dan menyimpan pesanan serta bukti dalam satu commit yang idempoten. Foto bukti hanya dapat dibaca admin. Pesanan lama dan rute `/nota/:id` tetap didukung.
- Saat mengubah aturan atau indeks, tinjau perubahan sebelum menerbitkannya ke proyek.

      npx firebase-tools@latest deploy --only "firestore:rules,firestore:indexes" --project mwscoffee-8271f

Untuk pengujian dengan data terpisah, jalankan Authentication dan Firestore Emulator dalam proyek demo. Dengan Java 21 sampai 24, gunakan Firebase CLI 15.0.0. Di terminal pertama jalankan emulator.

    npx firebase-tools@15.0.0 emulators:start --project demo-mwscoffee --only "auth,firestore"

Di terminal PowerShell kedua jalankan Vite dengan mode emulator. Buat akun admin demo dan dokumen izinnya menggunakan data emulator sebelum mengisi rekening dan menu contoh.

    $env:VITE_USE_EMULATORS = 'true'
    npm run dev

Atur `MWS_GUEST_SECRET` di `.env.local` jika ingin mempertahankan akses pesanan emulator setelah Vite dimulai ulang. Gunakan 32 byte acak dalam format 64 karakter heksadesimal.

## Ganti foto dan logo

Foto sementara memakai foto Pexels. Ganti file WebP berikut satu per satu sambil mempertahankan nama file, atau ubah URL foto produk di panel admin. [Lisensi Pexels](https://www.pexels.com/license/)

- `public/images/coffee-hero.webp` untuk foto beranda. [Foto asli](https://www.pexels.com/photo/moody-glass-of-coffee-in-dramatic-sunlight-37462647/)
- `public/images/cafe-interior.webp` untuk foto profil kafe. [Foto asli](https://www.pexels.com/photo/a-large-window-with-plants-and-a-table-15138577/)
- `public/images/kopi-susu.webp` untuk Kopi Susu MWS. [Foto asli](https://www.pexels.com/photo/iced-coffee-in-a-glass-17072608/)
- `public/images/americano.webp` untuk Iced Americano. [Foto asli](https://www.pexels.com/photo/refreshing-iced-black-coffee-in-a-white-mug-30290758/)
- `public/images/matcha.webp` untuk Matcha Latte. [Foto asli](https://www.pexels.com/photo/a-glass-of-matcha-latte-8004562/)
- `public/images/croissant.webp` untuk Butter Croissant. [Foto asli](https://www.pexels.com/photo/delicious-croissant-and-latte-on-cafe-table-32118340/)

Logo digambar ulang sebagai vektor berdasarkan logo yang disediakan. `public/images/mws-logo.svg` menampilkan logo lengkap. `public/images/mws-mark.svg` dipakai pada navigasi dan favicon.

Susunan profil dan navigasi mengambil inspirasi dari [Yayasan Al-Maghfirah](https://almaghfirah.or.id/).
