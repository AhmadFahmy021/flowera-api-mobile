/**
 * Helper bersama skrip demo: koneksi DB tanpa log SQL, klien storage S3
 * (RustFS/MinIO, sama dengan MinioService), penghapusan user berantai
 * mengikuti FK, dan validasi file gambar.
 *
 * Semua query memakai SQL mentah supaya kolom (termasuk CREATED_AT) bisa
 * diisi persis tanpa efek samping service (Midtrans, notifikasi, dsb.).
 */
import * as fs from 'fs';
import * as path from 'path';
import { DataSource, DataSourceOptions, EntityManager } from 'typeorm';
import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { AppDataSource } from '../../src/database/data-source';

export type Db = Pick<EntityManager, 'query'>;

/* ───────────── Database ───────────── */

export async function connect(): Promise<DataSource> {
  // Log SQL dimatikan: parameter berisi hash password & data pribadi.
  const ds = new DataSource({
    ...AppDataSource.options,
    logging: false,
  } as DataSourceOptions);
  await ds.initialize();
  return ds;
}

export async function ids(db: Db, sql: string, params: unknown[] = []): Promise<number[]> {
  const rows: { ID: number }[] = await db.query(sql, params);
  return rows.map((r) => Number(r.ID));
}

/** Satu baris INSERT ... RETURNING "ID". */
export async function insert(
  db: Db,
  table: string,
  values: Record<string, unknown>,
): Promise<number> {
  const cols = Object.keys(values);
  const sql = `INSERT INTO "${table}" (${cols.map((c) => `"${c}"`).join(', ')})
    VALUES (${cols.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING "ID"`;
  const rows: { ID: number }[] = await db.query(sql, Object.values(values));
  return Number(rows[0].ID);
}

/* ───────────── Penghapusan berantai ───────────── */

export interface PurgeResult {
  counts: Record<string, number>;
  /** Object key storage yang dirujuk data yang dihapus. */
  fileKeys: string[];
}

/**
 * Hapus permanen user beserta semua data turunannya (toko, produk, order,
 * keranjang, alamat, ...). Order milik user lain yang berisi produk/toko
 * user tersebut ikut terhapus utuh. Menolak bila salah satu user admin.
 */
export async function purgeUsers(db: Db, userIds: number[]): Promise<PurgeResult> {
  const counts: Record<string, number> = {};
  const fileKeys = new Set<string>();
  if (userIds.length === 0) return { counts, fileKeys: [] };

  const admins = await ids(db, `SELECT "ID" FROM "ADMIN" WHERE "USER_ID" = ANY($1)`, [userIds]);
  if (admins.length > 0) {
    throw new Error('Menolak menghapus: daftar berisi akun admin.');
  }

  const U = userIds;
  const S = await ids(db, `SELECT "ID" FROM "SELLER" WHERE "USER_ID" = ANY($1)`, [U]);
  const T = await ids(db, `SELECT "ID" FROM "STORE" WHERE "SELLER_ID" = ANY($1)`, [S]);
  const P = await ids(db, `SELECT "ID" FROM "PRODUCT" WHERE "STORE_ID" = ANY($1)`, [T]);
  const V = await ids(db, `SELECT "ID" FROM "PRODUCT_VARIANT" WHERE "PRODUCT_ID" = ANY($1)`, [P]);
  const A = await ids(
    db,
    `SELECT "ID" FROM "ADDON_PRODUCT" WHERE "PRODUCT_ID" = ANY($1) OR "PRODUCT_VARIANT_ID" = ANY($2)`,
    [P, V],
  );
  const O = await ids(
    db,
    `SELECT "ID" FROM "ORDER" WHERE "USER_ID" = ANY($1)
     UNION SELECT DISTINCT "ORDER_ID" FROM "ORDER_ITEM"
       WHERE "STORE_ID" = ANY($2) OR "PRODUCT_ID" = ANY($3)`,
    [U, T, P],
  );
  const R = await ids(
    db,
    `SELECT "ID" FROM "REVIEW" WHERE "ORDER_ID" = ANY($1) OR "PRODUCT_ID" = ANY($2) OR "USER_ID" = ANY($3)`,
    [O, P, U],
  );
  const D = await ids(
    db,
    `SELECT "ID" FROM "DISCOUNT" WHERE "STORE_ID" = ANY($1) OR "PRODUCT_ID" = ANY($2)`,
    [T, P],
  );
  const W = await ids(db, `SELECT "ID" FROM "WISHLIST" WHERE "USER_ID" = ANY($1)`, [U]);
  const PR = await ids(db, `SELECT "ID" FROM "PROFILE" WHERE "USER_ID" = ANY($1)`, [U]);

  const collect = async (sql: string, params: unknown[]) => {
    const rows: { K: string | null }[] = await db.query(sql, params);
    for (const r of rows) {
      if (r.K && !/^https?:/i.test(r.K)) fileKeys.add(r.K.replace(/^\/+/, ''));
    }
  };
  await collect(`SELECT "AVATAR" AS "K" FROM "USERS" WHERE "ID" = ANY($1)`, [U]);
  await collect(`SELECT "LOGO" AS "K" FROM "STORE" WHERE "ID" = ANY($1)`, [T]);
  await collect(
    `SELECT "IMAGE_URL" AS "K" FROM "PRODUCT_IMAGE"
     WHERE "PRODUCT_ID" = ANY($1) OR "PRODUCT_VARIANT_ID" = ANY($2) OR "ADDON_PRODUCT_ID" = ANY($3)`,
    [P, V, A],
  );
  await collect(
    `SELECT "IMAGE_URL" AS "K" FROM "ORDER_IMAGE_CONFIRMED" WHERE "ORDER_ID" = ANY($1) OR "USER_ID" = ANY($2)`,
    [O, U],
  );
  await collect(`SELECT "IMAGE_URL" AS "K" FROM "REVIEW_IMAGE" WHERE "REVIEW_ID" = ANY($1)`, [R]);

  const del = async (table: string, where: string, params: unknown[]) => {
    const rows: { n: number }[] = await db.query(
      `WITH d AS (DELETE FROM "${table}" WHERE ${where} RETURNING 1) SELECT count(*)::int AS n FROM d`,
      params,
    );
    counts[table] = (counts[table] ?? 0) + Number(rows[0]?.n ?? 0);
  };

  // Urutan mengikuti FK (anak dulu). Semua FK di skema ini NO ACTION.
  await del('REVIEW_IMAGE', `"REVIEW_ID" = ANY($1)`, [R]);
  await del('REVIEW', `"ID" = ANY($1)`, [R]);
  await del('ORDER_IMAGE_CONFIRMED', `"ORDER_ID" = ANY($1) OR "USER_ID" = ANY($2)`, [O, U]);
  await del('PAYMENT_ORDER', `"ORDER_ID" = ANY($1)`, [O]);
  await del('ORDER_ITEM', `"ORDER_ID" = ANY($1)`, [O]);
  await del('ORDER', `"ID" = ANY($1)`, [O]);
  await del('DISCOUNT_USAGE', `"USER_ID" = ANY($1) OR "DISCOUNT_ID" = ANY($2)`, [U, D]);
  await del('DISCOUNT', `"ID" = ANY($1)`, [D]);
  await del('CART', `"USER_ID" = ANY($1) OR "PRODUCT_ID" = ANY($2)`, [U, P]);
  await del('WISHLIST_ITEM', `"WISHLIST_ID" = ANY($1) OR "PRODUCT_ID" = ANY($2)`, [W, P]);
  await del('WISHLIST', `"ID" = ANY($1)`, [W]);
  await del(
    'PRODUCT_IMAGE',
    `"PRODUCT_ID" = ANY($1) OR "PRODUCT_VARIANT_ID" = ANY($2) OR "ADDON_PRODUCT_ID" = ANY($3)`,
    [P, V, A],
  );
  await del('ADDON_PRODUCT', `"ID" = ANY($1)`, [A]);
  await del('PRODUCT_VARIANT', `"ID" = ANY($1)`, [V]);
  await del('PRODUCT', `"ID" = ANY($1)`, [P]);
  await del('FAQ_STORE', `"STORE_ID" = ANY($1)`, [T]);
  await del('STORE', `"ID" = ANY($1)`, [T]);
  await del('SELLER', `"ID" = ANY($1)`, [S]);
  await del('ADDRESS', `"PROFILE_ID" = ANY($1)`, [PR]);
  await del('PROFILE', `"ID" = ANY($1)`, [PR]);
  await del('USER_SUBSCRIPTION', `"USER_ID" = ANY($1)`, [U]);
  await del('USERS', `"ID" = ANY($1)`, [U]);

  for (const k of Object.keys(counts)) if (counts[k] === 0) delete counts[k];
  return { counts, fileKeys: [...fileKeys] };
}

/* ───────────── Storage ───────────── */

function env(name: string): string {
  const v = process.env[name]?.trim();
  if (!v) throw new Error(`Env ${name} belum diisi`);
  return v;
}

export function storage() {
  const bucket = env('S3_BUCKET');
  const client = new S3Client({
    endpoint: env('S3_ENDPOINT'),
    region: process.env.S3_REGION?.trim() || 'us-east-1',
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== 'false',
    credentials: {
      accessKeyId: env('S3_ACCESS_KEY'),
      secretAccessKey: env('S3_SECRET_KEY'),
    },
  });
  return {
    async put(key: string, body: Buffer, contentType: string) {
      await client.send(
        new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType }),
      );
    },
    async remove(key: string) {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    },
  };
}

/** Hapus file storage; kegagalan dicatat, tidak menggagalkan proses. */
export async function removeFiles(keys: string[]): Promise<{ ok: number; failed: string[] }> {
  if (keys.length === 0) return { ok: 0, failed: [] };
  const s3 = storage();
  let ok = 0;
  const failed: string[] = [];
  for (const key of keys) {
    try {
      await s3.remove(key);
      ok++;
    } catch (e) {
      failed.push(`${key} (${e instanceof Error ? e.name : 'error'})`);
    }
  }
  return { ok, failed };
}

/* ───────────── Validasi gambar ───────────── */

export interface ImageInfo {
  width: number;
  height: number;
  mime: 'image/jpeg' | 'image/png' | 'image/webp';
}

/** Baca ukuran dari header JPEG/PNG/WebP tanpa dependensi tambahan. */
export function readImageInfo(buf: Buffer): ImageInfo | null {
  // PNG
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), mime: 'image/png' };
  }
  // WebP (VP8 / VP8L / VP8X)
  if (buf.length > 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8X') {
      return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3), mime: 'image/webp' };
    }
    if (chunk === 'VP8L') {
      const b = buf.readUInt32LE(21);
      return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1, mime: 'image/webp' };
    }
    if (chunk === 'VP8 ') {
      return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff, mime: 'image/webp' };
    }
    return null;
  }
  // JPEG: cari marker SOFn
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const marker = buf[i + 1];
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
      const len = buf.readUInt16BE(i + 2);
      const isSof = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
      if (isSof) {
        return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7), mime: 'image/jpeg' };
      }
      i += 2 + len;
    }
  }
  return null;
}

export interface ImageSpec {
  file: string;
  /** Rasio lebar/tinggi yang diharapkan UI. */
  ratio: number;
  minSize: number;
}

export interface LoadedImage extends ImageInfo {
  file: string;
  buffer: Buffer;
  ext: string;
}

const MAX_BYTES = 4 * 1024 * 1024;

/**
 * Muat & validasi semua gambar. Mengembalikan daftar masalah; tidak pernah
 * mengganti gambar yang hilang dengan placeholder.
 */
export function loadImages(
  dir: string,
  specs: ImageSpec[],
): { images: Map<string, LoadedImage>; problems: string[] } {
  const images = new Map<string, LoadedImage>();
  const problems: string[] = [];
  for (const spec of specs) {
    const base = spec.file.replace(/\.[a-z]+$/i, '');
    const found = ['.jpg', '.jpeg', '.png', '.webp']
      .map((ext) => path.join(dir, base + ext))
      .find((p) => fs.existsSync(p));
    if (!found) {
      problems.push(`HILANG   ${spec.file}`);
      continue;
    }
    const buffer = fs.readFileSync(found);
    const info = readImageInfo(buffer);
    const name = path.basename(found);
    if (!info) {
      problems.push(`FORMAT   ${name}: bukan JPEG/PNG/WebP yang valid`);
      continue;
    }
    if (buffer.length > MAX_BYTES) {
      problems.push(`BESAR    ${name}: ${(buffer.length / 1048576).toFixed(1)} MB (maks 4 MB)`);
    }
    const ratio = info.width / info.height;
    if (Math.abs(ratio - spec.ratio) / spec.ratio > 0.03) {
      problems.push(`RASIO    ${name}: ${info.width}x${info.height}, harus ${spec.ratio === 1 ? '1:1' : spec.ratio.toFixed(2)}`);
    }
    if (Math.min(info.width, info.height) < spec.minSize) {
      problems.push(`KECIL    ${name}: ${info.width}x${info.height}, minimal ${spec.minSize}px`);
    }
    images.set(spec.file, { ...info, file: name, buffer, ext: path.extname(found).toLowerCase().replace('.jpeg', '.jpg') });
  }
  return { images, problems };
}

export function rupiah(n: number): string {
  return `Rp ${n.toLocaleString('id-ID')}`;
}
