# Data demo Flowera

Seeder untuk rekaman video promosi: 1 pembeli (2 alamat), 1 penjual + toko,
10 produk (31 add-on), lengkap dengan foto. Pesanan contoh (12, mencakup semua
status) dan 2 item keranjang hanya dibuat bila diminta dengan `--with-orders`.
Semua data fiktif. **Jangan dijalankan di database production.**

## Langkah

1. Buat gambar dari prompt di [`images/PROMPTS.md`](images/PROMPTS.md), lalu simpan
   di `scripts/demo/images/` dengan nama file yang sama (`.jpg`/`.png`/`.webp`,
   rasio 1:1, maks 4 MB).
2. Cek dulu tanpa mengubah data: `npm run seed:demo:dry`
3. Isi data: `npm run seed:demo`
   - gambar di folder lain: `npm run seed:demo -- --images "<folder>"`
   - ikut buat pesanan contoh: `npm run seed:demo -- --with-orders`

Seeder bisa dijalankan ulang kapan saja. Akun demo (dicari berdasarkan email)
beserta toko, produk, pesanan, dan keranjangnya dihapus lalu dibuat ulang, jadi
tidak ada data ganda.

**Pesanan yang kamu buat manual lewat aplikasi ikut terhapus bila seeder
dijalankan ulang.** Karena itu seeder menolak jalan selama akun demo punya
pesanan manual; tambahkan `--force` bila memang ingin menghapusnya.

Dengan `--with-orders`, tanggal pesanan dihitung mundur dari waktu seeder
dijalankan, jadi **jalankan ulang sebelum merekam** supaya pesanan "Belum Bayar"
masih dalam batas 15 menit dan semua tanggal tetap dalam 30 hari terakhir.

Seeder menulis langsung ke database: tidak ada pembayaran Midtrans, tidak ada
cek ongkir RajaOngkir, dan tidak ada notifikasi/email yang terkirim.

## Akun

| Peran | Email | Password |
|---|---|---|
| Pembeli | `pembeli.demo@flowera.id` | `FloweraDemo2026` (atau env `DEMO_PASSWORD`) |
| Penjual | `penjual.demo@flowera.id` | sama |

## Catatan

- Skema tidak punya kolom banner toko dan stok produk, jadi keduanya tidak diisi.
- Rating produk/toko diisi langsung; tabel `REVIEW` unik per user sehingga
  ulasan tidak bisa dibuat untuk banyak produk.
- Foto konfirmasi hasil rangkaian memakai ulang foto produk pesanan tersebut.
- Pesanan "Belum Bayar" tidak punya QR Midtrans sungguhan. Jangan tekan
  "Lihat QR Pembayaran" pada pesanan itu; untuk merekam QR, buat pesanan baru
  lewat checkout (Midtrans sandbox).
- `clean-test-data.ts --user-ids 1,2 [--confirm]` menghapus akun test tertentu
  beserta datanya (tanpa `--confirm` hanya menampilkan rencana hapus).
- `seed-stores.ts [--confirm]` menambah 4 toko pendamping dan 3 kategori supaya
  daftarnya tidak hanya berisi satu-dua baris; `--remove [--confirm]` menghapusnya.
  Tanpa `--confirm` semua perubahan dibatalkan. Akun penjualnya tidak bisa login.
