# Laundry POS — Next.js

Sistem kasir dan manajemen laundry untuk deployment Vercel. Mencakup pelanggan, paket harga, transaksi kiloan/satuan, pembayaran, notifikasi WhatsApp, keuangan, gaji karyawan, laba bersih, pengguna, dan pengaturan.

## Fitur

- **Kasir (POS)** — pilih pelanggan, layanan kg/pcs, hitung berat, diskon, biaya tambahan, tunai/QRIS/transfer, kembalian, dan struk.
- **Pelanggan** — nama, nomor telepon/WhatsApp, alamat, catatan, riwayat transaksi.
- **Transaksi** — filter status/pembayaran, pencarian, ubah status (baru → proses → siap → selesai), pembayaran tambahan, pembatalan oleh admin, cetak struk.
- **WhatsApp** — template pesan dan tombol satu klik untuk konfirmasi order, cucian siap, dan pembayaran. Tidak memerlukan API WhatsApp berbayar.
- **Paket & harga** — layanan kiloan/satuan, harga, estimasi selesai, aktif/nonaktif.
- **Keuangan (admin)** — pemasukan, pengeluaran, gaji, laba bersih, piutang, grafik 6 bulan, ekspor CSV.
- **Gaji & karyawan (admin)** — data karyawan, penggajian bulanan, bonus/potongan, status dibayar.
- **Pengguna (admin)** — role admin/kasir, reset password, aktif/nonaktif.
- **Pengaturan (admin)** — profil usaha, struk, template WhatsApp, ekspor data JSON.
- **Role** — admin dapat mengakses semua fitur; kasir hanya operasional (kasir, transaksi, pelanggan, daftar harga).

## Database

Aplikasi memakai **Turso/libSQL** agar data persisten di Vercel.

- **Lokal** — tanpa env, otomatis memakai file SQLite `data/laundry.db`.
- **Vercel** — wajib mengatur `TURSO_DATABASE_URL` dan `TURSO_AUTH_TOKEN`. File SQLite lokal tidak dapat dipakai sebagai penyimpanan permanen di Vercel.

### Menyiapkan Turso

```bash
# instal CLI Turso (sekali)
curl -sSfL https://get.tur.so/install.sh | bash

turso auth signup
turso db create laundry-pos
turso db show laundry-pos --url
turso db tokens create laundry-pos
```

Pilih lokasi database Turso terdekat dengan pengguna (misalnya Singapura) agar respons cepat. Proyek ini menyetel region fungsi Vercel ke `sin1` melalui `vercel.json`; sesuaikan jika pengguna berada di wilayah lain.

Simpan URL dan token ke `.env.local` untuk pengembangan memakai database remote, atau ke Environment Variables Vercel untuk produksi.

## Menjalankan lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`.

Untuk menjalankan versi produksi secara lokal:

```bash
npm run build
npm start
```

Akun awal saat database masih kosong (lokal):

| Role | Username | Password |
| --- | --- | --- |
| Admin | `admin` | `admin123` |
| Kasir | `kasir` | `kasir123` |

Segera ganti password setelah login pertama.

## Deploy ke Vercel

1. Push project ke GitHub (remote `origin` sudah tersedia).
2. Import repository di [vercel.com/new](https://vercel.com/new).
3. Tambahkan Environment Variables:
   - `TURSO_DATABASE_URL` — URL database Turso.
   - `TURSO_AUTH_TOKEN` — token database Turso.
   - `SEED_ADMIN_PASSWORD` — **wajib** untuk seed admin pertama di Vercel.
   - `SEED_ADMIN_USERNAME` — opsional, default `admin`.
   - `SEED_KASIR_PASSWORD` — opsional. Jika diisi, akun kasir awal ikut dibuat.
   - `APP_TIMEZONE` — opsional, default `Asia/Jakarta`.
4. Deploy. Skema database dibuat otomatis pada request pertama.
5. Login memakai username/password admin yang diatur di env, lalu buat akun kasir dari menu **Pengguna**.

> Jika `SEED_ADMIN_PASSWORD` belum diatur saat database masih kosong, login akan menampilkan pesan konfigurasi. Tambahkan env lalu redeploy/retry.

## Variabel lingkungan

Lihat `.env.example`.

| Variable | Wajib | Keterangan |
| --- | --- | --- |
| `TURSO_DATABASE_URL` | Di Vercel | `libsql://...` atau `https://...` |
| `TURSO_AUTH_TOKEN` | Di Vercel | Token akses Turso |
| `SEED_ADMIN_PASSWORD` | Di Vercel | Password admin saat seed awal |
| `SEED_ADMIN_USERNAME` | Tidak | Default `admin` |
| `SEED_KASIR_PASSWORD` | Tidak | Membuat akun kasir awal |
| `SEED_KASIR_USERNAME` | Tidak | Default `kasir` |
| `APP_TIMEZONE` | Tidak | Default `Asia/Jakarta` |
| `COOKIE_SECURE` | Tidak | Set `true` jika HTTPS non-Vercel |

## Backup

- **Ekspor data** di menu Pengaturan mengunduh seluruh data operasional dalam JSON (tanpa password).
- **Backup penuh database** dilakukan dari dashboard Turso (database remote) atau dengan menyalin `data/laundry.db` saat pengembangan lokal.
- Ekspor CSV laporan keuangan tersedia di menu Keuangan.

## Catatan

- Waktu transaksi dan laporan memakai zona `Asia/Jakarta` (dapat diubah dengan `APP_TIMEZONE`).
- Notifikasi WhatsApp membuka tautan resmi `wa.me`; pesan tetap dikirim dari akun WhatsApp pengguna.
- Password disimpan dengan scrypt, sesi disimpan di database dan cookie HttpOnly.
- Untuk keamanan produksi, gunakan password admin yang kuat dan buat akun kasir terpisah.
