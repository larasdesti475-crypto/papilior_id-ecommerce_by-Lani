# papilior_id — Website E-commerce

Toko online kerudung **papilior_id**: Pashmina, Segi Empat, dan Instant.

**Demo:** https://larasdesti475-crypto.github.io/papilior_id-ecommerce_by-Lani/

## Fitur

**Untuk pembeli**
- Katalog produk dengan filter kategori, pencarian, dan urutan harga/nama
- Halaman detail produk dengan **galeri banyak foto** yang bisa digeser/di-scroll, thumbnail, dan mode perbesar (zoom)
- Info stok real-time (stok menipis / habis)
- Keranjang belanja
- **Daftar & login akun**, termasuk lupa password
- Checkout dengan alamat pengiriman (bisa disimpan untuk belanja berikutnya)
- **Pembayaran online via Midtrans** (QRIS, GoPay, ShopeePay, OVO, Virtual Account) atau **transfer manual**
- Gratis ongkir otomatis di atas nominal tertentu
- Halaman **Akun Saya**: riwayat pesanan, status, nomor resi, bayar ulang, dan batalkan pesanan

**Untuk admin**
- Dashboard ringkas: pesanan perlu diproses, pendapatan, stok menipis
- Kelola pesanan: ubah status (Dibayar → Diproses → Dikirim → Selesai) dan isi nomor resi
- Kelola produk: tambah/edit/hapus, upload banyak foto, atur urutan foto, dan update stok cepat
- Pengaturan toko: nomor WhatsApp, rekening, ongkir, dan aktif/nonaktif Midtrans
- Daftar email pelanggan newsletter

## Teknologi
- HTML, CSS, JavaScript (tanpa framework), di-host di **GitHub Pages**
- **Supabase**: database PostgreSQL, login/auth, penyimpanan foto, dan Edge Functions
- **Midtrans Snap** untuk payment gateway

## Keamanan
- Harga dan total pesanan dihitung di **server** (tidak bisa diubah dari browser)
- Stok dikunci saat checkout, jadi tidak bisa terjual melebihi stok
- Row Level Security: pembeli hanya bisa melihat pesanannya sendiri, dan hanya admin yang bisa mengubah produk/pesanan
- Notifikasi pembayaran Midtrans diverifikasi dengan signature key

## Struktur
```
├── index.html        Beranda & katalog
├── product.html      Detail produk + galeri
├── login.html        Masuk / daftar / lupa password
├── checkout.html     Checkout & pembayaran
├── account.html      Akun & riwayat pesanan
├── admin.html        Admin panel
├── config.js         Kunci Supabase & Midtrans (yang aman untuk publik)
├── style.css, shop.css
├── js/               Kode JavaScript tiap halaman
├── assets/products/  Foto produk
└── supabase/
    ├── database.sql  Struktur database + data awal
    └── functions/    create-payment & midtrans-webhook (Midtrans)
```

## Setup
Lihat **[PANDUAN-SETUP.md](PANDUAN-SETUP.md)**.

---
Dibuat oleh Lani · © 2026 papilior_id
