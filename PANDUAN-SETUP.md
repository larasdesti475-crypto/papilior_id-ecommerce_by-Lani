# Panduan Setup papilior_id E-commerce

Ikuti langkah ini **berurutan**. Perkiraan waktu: 45–60 menit.

> 🔒 **Jangan pernah membagikan** ke siapa pun (termasuk ke chat): *Database password*, *service_role / secret key* Supabase, dan *Server Key* Midtrans.
> Yang **boleh** ditaruh di website hanya: *Project URL*, *anon / publishable key*, dan *Client Key* Midtrans.

---

## Langkah 1 — Buat database di Supabase

1. Buka <https://supabase.com>, lalu login → **New project**.
   - Name: `papilior-id`
   - Database password: buat sendiri dan simpan baik-baik
   - Region: **Southeast Asia (Singapore)**
2. Tunggu sampai project selesai dibuat (±2 menit).
3. Menu kiri → **SQL Editor** → **New query**.
4. Buka file `supabase/database.sql`, **copy semua isinya**, paste ke SQL Editor, lalu klik **Run**.
   Kalau muncul "Success. No rows returned", berarti berhasil ✅
   (16 produk lama otomatis masuk ke database, masing-masing dengan stok awal 20.)

## Langkah 2 — Atur alamat website untuk login

Menu kiri → **Authentication** → **URL Configuration**:
- **Site URL**: `https://larasdesti475-crypto.github.io/papilior_id-ecommerce_by-Lani/`
- **Redirect URLs** → Add URL: `https://larasdesti475-crypto.github.io/papilior_id-ecommerce_by-Lani/**`
- Klik **Save**.

> 📧 Secara bawaan, pembeli baru harus klik link konfirmasi di email. Email bawaan Supabase dibatasi cuma beberapa email per jam.
> Kalau tokonya sudah ramai, sambungkan SMTP sendiri di **Authentication → Emails → SMTP Settings** (misalnya pakai Resend atau Brevo, ada paket gratisnya).
> Untuk uji coba, konfirmasi email boleh dimatikan sementara di **Authentication → Sign In / Providers → Email → Confirm email**.

## Langkah 3 — Hubungkan website ke database

1. Di Supabase, klik tombol **Connect** di bagian atas (atau buka **Project Settings → API Keys**).
2. Copy **Project URL** dan **anon public key** (di project baru namanya *Publishable key*, diawali `sb_publishable_`).
3. Buka file `config.js`, lalu isi:
   ```js
   SUPABASE_URL: "https://abcdefgh.supabase.co",
   SUPABASE_ANON_KEY: "eyJhbGciOi...  atau  sb_publishable_...",
   ```

## Langkah 4 — Upload ke GitHub

1. Buka repo → tombol **+** → **Upload files**.
2. Drag **semua file dan folder dari ZIP ini**: `index.html`, `product.html`, `login.html`, `checkout.html`, `account.html`, `admin.html`, `config.js`, `shop.css`, `README.md`, `PANDUAN-SETUP.md`, folder `js`, dan folder `supabase`.
   File yang namanya sama akan otomatis tertimpa.
3. Klik **Commit changes**.
4. File lama yang sudah tidak dipakai boleh dihapus: `script.js`, `assets/products.json`, dan `assets/image-manifest.json`.
   Folder `assets/products` (foto-foto) **jangan dihapus**.
5. Tunggu 1–2 menit, lalu buka website kamu. Produk sekarang tampil dari database.

## Langkah 5 — Jadikan akunmu admin

1. Di website, klik **Masuk** → **Daftar**, lalu buat akun pakai email kamu (konfirmasi email-nya kalau diminta).
2. Di Supabase → **SQL Editor** → New query, lalu jalankan (ganti emailnya):
   ```sql
   update public.profiles set role = 'admin' where email = 'emailkamu@gmail.com';
   ```
3. Refresh website. Tombol di kanan atas berubah jadi **Admin**, lalu klik untuk membuka admin panel.
4. Di **Admin → Pengaturan**, isi **nomor WhatsApp toko**, **info rekening**, dan **ongkir**, lalu klik Simpan.
5. Di **Admin → Produk & Stok**, cek nama, harga, foto, dan **stok asli** tiap produk.

✅ Sampai sini toko sudah bisa dipakai: pembeli bisa daftar, checkout, dan bayar lewat **transfer manual**.

---

## Langkah 6 — Pembayaran online Midtrans (mode Sandbox / uji coba)

### 6a. Ambil kunci Midtrans
1. Login ke <https://dashboard.midtrans.com>, lalu pastikan mode **Sandbox** aktif (ada toggle di kiri atas).
2. **Settings → Access Keys**: copy **Client Key** dan **Server Key**.

### 6b. Pasang function pembayaran di Supabase
1. Supabase → menu **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. Nama function: `create-payment`. Hapus contoh kodenya, paste seluruh isi `supabase/functions/create-payment/index.ts`, lalu klik **Deploy**.
3. Ulangi untuk function kedua: nama `midtrans-webhook`, isi dari `supabase/functions/midtrans-webhook/index.ts`.
4. Untuk **kedua** function: buka function-nya → tab **Details/Settings** → **matikan "Verify JWT" / "Enforce JWT verification"** → Save.
   (Keamanannya sudah diurus di dalam kode: `create-payment` mengecek login pembeli sendiri, dan `midtrans-webhook` mengecek tanda tangan resmi dari Midtrans.)
5. **Edge Functions → Secrets** → tambahkan:
   - `MIDTRANS_SERVER_KEY` = Server Key Sandbox (diawali `SB-Mid-server-`)
   - `MIDTRANS_IS_PRODUCTION` = `false`

### 6c. Sambungkan notifikasi Midtrans
Midtrans → **Settings → Payment** (atau **Configuration**) → **Payment Notification URL**:
```
https://<kode-project-kamu>.supabase.co/functions/v1/midtrans-webhook
```
Klik Save. `<kode-project-kamu>` sama dengan yang ada di SUPABASE_URL.

### 6d. Aktifkan di website
1. `config.js` → `MIDTRANS_CLIENT_KEY: "SB-Mid-client-xxxx"`, lalu upload ulang file ini ke GitHub.
2. **Admin → Pengaturan** → centang **Aktifkan pembayaran online (Midtrans)** → Simpan.
3. Coba checkout → pilih **Bayar online** → bayar pakai simulator: <https://simulator.sandbox.midtrans.com>.
   Kalau berhasil, status pesanan otomatis berubah jadi **Dibayar**.

## Langkah 7 — Midtrans mode asli (setelah akun diverifikasi Midtrans)

1. Midtrans → pindah ke mode **Production** → ambil Client Key dan Server Key production.
2. Supabase **Secrets**: ganti `MIDTRANS_SERVER_KEY` dengan Server Key production, dan ubah `MIDTRANS_IS_PRODUCTION` = `true`.
3. `config.js`: isi Client Key production dan ubah `MIDTRANS_PRODUCTION: true`, lalu upload ke GitHub.
4. Isi lagi **Payment Notification URL** di dashboard Midtrans Production (alamatnya sama seperti langkah 6c).

---

## Cara pakai sehari-hari (admin)

| Mau apa | Caranya |
|---|---|
| Lihat pesanan baru | Admin → **Pesanan** (filter "Perlu tindakan") |
| Konfirmasi transfer manual | Cek mutasi rekening → ubah status jadi **Dibayar** |
| Kirim barang | Ubah status jadi **Dikirim** dan isi **nomor resi**, pembeli bisa lihat di akunnya |
| Tambah produk | Produk & Stok → **+ Tambah produk** → isi data → pilih banyak foto sekaligus |
| Ubah urutan foto | Edit produk → tombol ← → di foto (foto pertama = foto utama) |
| Update stok | Langsung ketik di kolom stok atau klik − / + |
| Stop jual sementara | Edit produk → hilangkan centang "Tampilkan di toko" |

Stok berkurang otomatis saat ada pesanan, dan kembali otomatis kalau pesanan dibatalkan (termasuk kalau pembayaran Midtrans kedaluwarsa setelah 24 jam).

## Kalau ada masalah

- **"Website belum terhubung ke database"** → `config.js` belum diisi atau belum ter-upload.
- **Produk tidak muncul** → pastikan `database.sql` sudah di-Run (langkah 1).
- **Tidak bisa buka admin** → jalankan SQL di langkah 5, pastikan emailnya sama persis.
- **"Gagal membuat pembayaran"** → cek Secrets `MIDTRANS_SERVER_KEY`, dan pastikan Verify JWT sudah dimatikan (langkah 6b). Lihat juga Edge Functions → `create-payment` → **Logs**.
- **Sudah bayar tapi status belum berubah** → cek Notification URL di Midtrans (langkah 6c) dan Logs `midtrans-webhook`.
