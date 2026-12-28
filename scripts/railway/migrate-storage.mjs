/**
 * Salin foto dari storage lama (S3_* di `.env`) ke bucket baru
 * (S3_* dari `railway run`), sekaligus dikecilkan ke sisi terpanjang 1200 px.
 *
 *   node scripts/railway/migrate-storage.mjs
 *     hanya menampilkan rencana
 *   npx @railway/cli run --service flowera-api node scripts/railway/migrate-storage.mjs --confirm
 *     menyalin
 *
 * Nama file tidak berubah, jadi database tidak perlu disentuh. Storage lama
 * hanya dibaca. Aman diulang: file yang sudah ada di tujuan dilewati, kecuali
 * memakai --force.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import dotenv from 'dotenv';
import sharp from 'sharp';

const MAX_SIDE = 1200;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const confirm = process.argv.includes('--confirm');
const force = process.argv.includes('--force');

function storage(env, label) {
  for (const key of ['S3_ENDPOINT', 'S3_BUCKET', 'S3_ACCESS_KEY', 'S3_SECRET_KEY']) {
    if (!env[key]?.trim()) throw new Error(`${key} untuk ${label} masih kosong.`);
  }
  return {
    bucket: env.S3_BUCKET.trim(),
    endpoint: env.S3_ENDPOINT.trim(),
    client: new S3Client({
      endpoint: env.S3_ENDPOINT.trim(),
      region: env.S3_REGION?.trim() || 'us-east-1',
      forcePathStyle: env.S3_FORCE_PATH_STYLE?.trim() !== 'false',
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY.trim(),
        secretAccessKey: env.S3_SECRET_KEY.trim(),
      },
    }),
  };
}

async function list({ client, bucket }) {
  const keys = [];
  let token;
  do {
    const page = await client.send(
      new ListObjectsV2Command({ Bucket: bucket, ContinuationToken: token }),
    );
    keys.push(...(page.Contents ?? []).map((item) => item.Key));
    token = page.NextContinuationToken;
  } while (token);
  return keys;
}

async function exists({ client, bucket }, key) {
  try {
    await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch (error) {
    if (error?.$metadata?.httpStatusCode === 404) return false;
    throw error;
  }
}

/** Kecilkan gambar; file selain gambar atau yang tidak mengecil dibiarkan. */
async function shrink(body, contentType) {
  try {
    const image = sharp(body).rotate();
    const { hasAlpha } = await sharp(body).metadata();
    image.resize(MAX_SIDE, MAX_SIDE, { fit: 'inside', withoutEnlargement: true });
    const small = hasAlpha
      ? { body: await image.webp({ quality: 82 }).toBuffer(), contentType: 'image/webp' }
      : { body: await image.jpeg({ quality: 82, mozjpeg: true }).toBuffer(), contentType: 'image/jpeg' };
    if (small.body.length < body.length) return small;
  } catch {
    // Bukan gambar yang dikenali: salin apa adanya.
  }
  return { body, contentType };
}

const mb = (bytes) => `${(bytes / 1e6).toFixed(1)} MB`;

async function main() {
  // `.env` dibaca dari file, bukan process.env, karena `railway run` mengisi
  // process.env dengan variabel milik service di Railway.
  const source = storage(dotenv.parse(fs.readFileSync(path.join(ROOT, '.env'))), 'storage lama');
  if (confirm && !process.env.RAILWAY_PROJECT_ID) {
    throw new Error('Jalankan lewat `npx @railway/cli run --service flowera-api ...`.');
  }
  const target = confirm ? storage(process.env, 'bucket Railway') : null;
  if (target && target.endpoint === source.endpoint && target.bucket === source.bucket) {
    throw new Error('Storage tujuan sama dengan storage lama.');
  }

  const keys = await list(source);
  const total = { before: 0, after: 0, copied: 0, skipped: 0 };
  const queue = [...keys];

  async function worker() {
    for (let key = queue.shift(); key !== undefined; key = queue.shift()) {
      if (target && !force && (await exists(target, key))) {
        total.skipped += 1;
        continue;
      }
      const object = await source.client.send(
        new GetObjectCommand({ Bucket: source.bucket, Key: key }),
      );
      const original = Buffer.from(await object.Body.transformToByteArray());
      const result = await shrink(original, object.ContentType);
      total.before += original.length;
      total.after += result.body.length;

      if (target) {
        await target.client.send(
          new PutObjectCommand({
            Bucket: target.bucket,
            Key: key,
            Body: result.body,
            ContentType: result.contentType,
          }),
        );
        const saved = await target.client.send(
          new HeadObjectCommand({ Bucket: target.bucket, Key: key }),
        );
        if (saved.ContentLength !== result.body.length) {
          throw new Error(`Ukuran ${key} di tujuan tidak cocok.`);
        }
        total.copied += 1;
      }
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));

  console.log(`${keys.length} file di storage lama.`);
  console.log(`Ukuran: ${mb(total.before)} menjadi ${mb(total.after)}.`);
  console.log(
    target
      ? `Disalin ${total.copied}, dilewati karena sudah ada ${total.skipped}.`
      : 'Belum ada yang disalin. Tambahkan --confirm untuk menyalin.',
  );
}

main().catch((error) => {
  console.error(`Gagal: ${error.message}`);
  process.exit(1);
});
