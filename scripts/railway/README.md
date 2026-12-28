# Deploy ke Railway

`Dockerfile` di root dipakai otomatis oleh Railway. Folder ini berisi dua alat
bantu; pasang sekali dengan `npm install` di dalam folder ini.

1. Di Railway, buat project dengan **Bucket** bernama `foto` dan service kosong
   bernama `flowera-api`, lalu *Settings → Networking → Generate Domain*.
2. Jalankan `node scripts/railway/make-env.mjs`, tempel isi `.env.railway` ke
   *Variables → RAW Editor* pada service `flowera-api`, lalu hapus filenya.
3. Hubungkan folder backend ini:

   ```bash
   npx @railway/cli login
   npx @railway/cli link
   ```

4. Salin foto (dikecilkan ke 1200 px, storage lama hanya dibaca):

   ```bash
   node scripts/railway/migrate-storage.mjs   # lihat rencana
   npx @railway/cli run --service flowera-api node scripts/railway/migrate-storage.mjs --confirm
   ```

5. Deploy dari root backend: `npx @railway/cli up --service flowera-api`.
6. Ganti URL notifikasi pembayaran di dashboard Midtrans Sandbox menjadi
   `https://<domain-railway>/api/payment/webhook`.

`.env.railway` berisi rahasia dan sudah masuk `.gitignore`.

Origin web selain localhost dan GitKarya didaftarkan lewat `CORS_ORIGINS`
(dipisah koma; mengisi variabel ini mengganti daftar bawaan).
