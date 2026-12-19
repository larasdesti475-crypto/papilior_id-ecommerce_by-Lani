# papilior_id — Website E-commerce

Website katalog kerudung responsive berbasis HTML, CSS, dan JavaScript. Tidak membutuhkan instalasi Node.js atau database untuk menjalankan versi katalog ini.

## Fitur
- Tampilan responsive desktop dan mobile
- Katalog produk dengan foto asli dari file ZIP yang diberikan
- Filter kategori: Pashmina, Segi Empat, Instant
- Pencarian produk dan pengurutan harga/nama
- Quick view produk
- Keranjang belanja tersimpan di browser (localStorage)
- Checkout melalui WhatsApp
- Form newsletter demo

## Menjalankan di komputer
1. Ekstrak ZIP project.
2. Buka folder `kerudung-ecommerce`.
3. Jalankan dengan Live Server di VS Code, atau gunakan Python:
   `python -m http.server 8000`
4. Buka `http://localhost:8000`.

> Disarankan menggunakan Live Server / local server karena katalog dibaca dari `assets/products.json`.

## Upload ke GitHub Pages
1. Buat repository baru di GitHub, misalnya `papilior-id-store`.
2. Upload seluruh isi folder ini (file `index.html`, `style.css`, `script.js`, folder `assets`).
3. Buka **Settings → Pages**.
4. Pada **Build and deployment**, pilih **Deploy from a branch**.
5. Pilih branch `main` dan folder `/ (root)`, lalu klik **Save**.
6. Tunggu proses deployment selesai. GitHub akan memberikan URL website.

## Pengaturan sebelum dipakai berjualan
- Buka `script.js`, cari `6281234567890`, lalu ganti dengan nomor WhatsApp toko. Gunakan format kode negara tanpa tanda `+`, spasi, atau strip.
- Periksa kembali nama produk, kategori, warna, dan harga di `assets/products.json`.
- Harga yang tersedia saat ini adalah contoh awal dan perlu disesuaikan dengan harga jual sebenarnya.
- Checkout WhatsApp belum memproses pembayaran otomatis. Website ini adalah storefront front-end; integrasi payment gateway, stok real-time, login, dan dashboard admin memerlukan backend/database.

## Struktur folder
```text
kerudung-ecommerce/
├── index.html
├── style.css
├── script.js
├── README.md
└── assets/
    ├── products.json
    └── products/
        ├── product-001.jpg
        ├── product-002.jpg
        └── ... (79 foto)
```
