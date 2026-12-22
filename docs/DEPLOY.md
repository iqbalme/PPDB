# Panduan Deploy

Aplikasi ini bersifat **stateless**: sesi disimpan di cookie bertanda tangan, konfigurasi dari `.env`, dan data di database eksternal. Cocok untuk VPS, PaaS (Render/Railway/Fly.io), maupun hosting Node.js lain.

## Checklist Sebelum Produksi

1. `.env`:
   - `DATABASE_URL` mengarah ke database produksi
   - `SESSION_SECRET` diganti string acak panjang, misal hasil `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
   - `ADMIN_PASSWORD` diganti password kuat
   - `SITE_URL` diisi URL publik final, mis. `https://ppdb.sekolah.sch.id` (dipakai canonical, Open Graph, JSON-LD, `robots.txt`, dan `sitemap.xml`)
2. Pastikan folder `data/wilayah_rows.csv.gz` (seed master wilayah bawaan) ikut ter-deploy (sudah termasuk dalam repo). Jalankan `npm run migrate` (atau biarkan aplikasi menjalankannya saat start) agar tabel `wilayah` terisi otomatis.
3. Penyimpanan file: **disarankan object storage S3-compatible** (Neon Object Storage, Supabase Storage, AWS S3, R2, MinIO) dengan mengisi variabel `AWS_*` + `STORAGE_BUCKET` di `.env` (lihat `docs/CONFIG.md`). Jika memakai mode lokal, folder `uploads/` harus **persisten** (berisi pas foto pendaftar & logo); di PaaS gunakan volume/disk permanen.
4. Pasang HTTPS di depan aplikasi (reverse proxy / fitur SSL platform) agar cookie & data aman.

## Opsi A — VPS (Ubuntu/Debian)

```bash
# 1. Install Node.js 20 LTS (contoh via NodeSource) & Nginx
sudo apt update
sudo apt install -y nginx
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# 2. Ambil kode
sudo mkdir -p /var/www/ppdb && sudo chown $USER /var/www/ppdb
cd /var/www/ppdb
# salin/upload project ke folder ini, lalu:
npm install --omit=dev

# 3. Konfigurasi .env
cp .env.example .env
nano .env

# 4. Siapkan database
npm run migrate

# 5. Jalankan permanen dengan PM2
sudo npm install -g pm2
pm2 start src/server.js --name ppdb
pm2 save && pm2 startup
```

Konfigurasi Nginx (`/etc/nginx/sites-available/ppdb`):

```nginx
server {
    listen 80;
    server_name ppdb.sekolah.sch.id;

    client_max_body_size 5M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Aktifkan & pasang sertifikat HTTPS:

```bash
sudo ln -s /etc/nginx/sites-available/ppdb /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d ppdb.sekolah.sch.id
```

Mode lokal: folder `uploads/` otomatis berada di `/var/www/ppdb/uploads` dan ikut persisten di VPS. Jika memakai object storage S3-compatible, folder ini tidak dipakai untuk file baru.

## Opsi B — Vercel

Project sudah dilengkapi `vercel.json` dan `api/index.js`, sehingga bisa dideploy sebagai Vercel Function tanpa mengubah kode. `src/server.js` tetap dipakai untuk VPS.

1. Import repository GitHub ke Vercel (Framework Preset: **Other**, Root Directory: root project).
2. Tambahkan Environment Variables di **Project Settings → Environment Variables** (Production & Preview):
   - `DATABASE_URL` — connection string database (Neon/PostgreSQL dengan `?sslmode=require`, atau MySQL/MariaDB).
   - `SESSION_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_NAMA`.
   - `UPLOAD_MAX_MB` (opsional), `APP_TIMEZONE` (opsional).
   - `SITE_URL` — URL publik produksi, mis. `https://ppdb.sekolah.sch.id`. Jika kosong, aplikasi memakai `VERCEL_PROJECT_PRODUCTION_URL` yang disediakan Vercel untuk canonical, Open Graph, JSON-LD, `robots.txt`, dan `sitemap.xml`.
   - **Penyimpanan file wajib S3-compatible** karena filesystem Vercel read-only:
     ```env
     STORAGE_DRIVER=s3
     AWS_ENDPOINT_URL_S3=https://xxxx.storage.c-5.ap-southeast-1.aws.neon.tech
     AWS_REGION=ap-southeast-1
     AWS_ACCESS_KEY_ID=...
     AWS_SECRET_ACCESS_KEY=...
     STORAGE_BUCKET=demo-uploads
     S3_FORCE_PATH_STYLE=true
     ```
3. (Disarankan) Jalankan migrasi sekali dari mesin lokal ke database produksi: isi `DATABASE_URL` produksi di `.env` lokal lalu `npm run migrate`. Jika belum dijalankan, `api/index.js` menjalankan `ensureDatabase()` otomatis saat request pertama (cold start). Pada database kosong, impor 91.219 data wilayah bisa memakan waktu belasan detik — `maxDuration` 60 detik sudah diatur di `vercel.json`.
4. Deploy (`vercel --prod` atau lewat push GitHub). Vercel mendeteksi `api/index.js` dan folder `public/`; tidak perlu Build Command khusus.
5. Setelah deploy, buka `https://<project>.vercel.app`, login admin, lalu uji unggah logo/pas foto untuk memastikan kredensial S3 benar.

Catatan Vercel:

- `vercel.json` mengatur region function `sin1` (Singapore) agar dekat dengan Neon `ap-southeast-1`; ganti `regions` bila database berada di region lain.
- Rewrite `/static/*` diarahkan ke aset CDN dari folder `public/`, sehingga URL `/static/...` di template tetap sama. Request lain diteruskan ke `api/index.js`.
- `includeFiles` memastikan template EJS (`src/views/**`) dan seed wilayah (`data/**`) ikut terbundel ke function.
- Batas ukuran body request Vercel 4,5 MB; default `UPLOAD_MAX_MB=2` aman.
- Jangan memakai `STORAGE_DRIVER=local` di Vercel — aplikasi akan menolak start dengan pesan yang jelas.
- Pool database per instance dibatasi 3 koneksi saat berjalan di Vercel.

## Opsi C — Render / Railway / PaaS sejenis

1. Push project ke repository Git (tanpa `.env`; `.gitignore` sudah mengecualikan).
2. Buat layanan **Web Service** baru, hubungkan repo.
3. Build command: `npm install`
4. Start command: `npm start`
5. Tambahkan environment variables: `DATABASE_URL`, `SESSION_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_NAMA`, `UPLOAD_MAX_MB`, `APP_TIMEZONE`, `SITE_URL`. Untuk penyimpanan file eksternal tambahkan juga `STORAGE_DRIVER=s3`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `STORAGE_BUCKET`.
   - Untuk PostgreSQL di Render/Neon, salin connection string lengkap (dengan `?sslmode=require`).
   - Untuk MySQL/MariaDB (mis. Aiven/PlanetScale/Railway), gunakan format `mysql://...` atau `mariadb://...`.
6. Deploy. Aplikasi otomatis membuat tabel & data awal saat start pertama.
7. Bila memakai mode lokal, tambahkan disk permanen dan mount ke `uploads` agar foto tidak hilang setiap redeploy; bila memakai object storage S3-compatible, langkah ini tidak diperlukan.

## Opsi D — Database Produksi

- **Neon / Supabase / Render PostgreSQL**: buat project, salin connection string dengan `sslmode=require`.
- **MySQL terkelola** (Aiven, Railway MySQL, dll.): pastikan user punya hak `CREATE`, `ALTER`, `INDEX`, `REFERENCES` pada database yang dipakai, lalu jalankan `npm run migrate` dari mesin yang bisa mengakses database tersebut (atau biarkan start pertama aplikasi yang melakukannya).

## Migrasi & Pembaruan

```bash
git pull
npm install --omit=dev
npm run migrate     # aman, hanya membuat yang belum ada
# restart proses (pm2 restart ppdb / redeploy di PaaS)
```

`npm run migrate -- --fresh` **menghapus seluruh tabel dan data** — jangan dipakai di produksi.

## Backup

- Database: gunakan fitur backup bawaan penyedia atau `pg_dump` / `mysqldump`.
- Foto & logo: mode lokal → cadangkan folder `uploads/`; mode S3-compatible → aktifkan versioning/backup pada bucket penyedia.
- Data pendaftar juga bisa diunduh kapan saja sebagai CSV dari panel admin (tombol **Export CSV** di halaman Data Pendaftar).
