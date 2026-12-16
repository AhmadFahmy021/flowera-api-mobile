/**
 * Seeder data demo Flowera (bisa dijalankan ulang tanpa data ganda).
 *
 *   npx ts-node -r tsconfig-paths/register -O '{"module":"commonjs"}' scripts/demo/seed-demo.ts [opsi]
 *
 * Opsi:
 *   --images <dir>  folder gambar (default scripts/demo/images)
 *   --with-orders   ikut buat 12 pesanan contoh + 2 item keranjang (default: tidak)
 *   --force         tetap jalan walau akun demo punya pesanan yang dibuat manual
 *   --prompts       tulis scripts/demo/images/PROMPTS.md (prompt + nama file gambar) lalu keluar
 *   --dry-run       jalankan seluruh insert dalam transaksi lalu ROLLBACK (tanpa gambar/upload)
 *   (tanpa opsi)    validasi gambar → upload ke storage → hapus data demo lama → isi ulang
 *
 * Cara kerja idempoten: akun demo dicari berdasarkan email; bila ada, akun
 * beserta toko/produk/pesanan/keranjangnya dihapus permanen lalu dibuat ulang.
 * Pesanan yang dibuat manual lewat aplikasi ikut terhapus, jadi seeder
 * menolak jalan bila ada pesanan seperti itu kecuali diberi --force.
 * Gambar diunggah ke object key tetap (mis. products/demo-<produk>.jpg)
 * sehingga upload ulang menimpa file yang sama.
 *
 * Data ditulis langsung ke database: tidak ada panggilan Midtrans,
 * RajaOngkir, maupun notifikasi.
 */
import * as bcrypt from 'bcrypt';
import { createHash, randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import {
  connect,
  Db,
  insert,
  loadImages,
  LoadedImage,
  purgeUsers,
  removeFiles,
  rupiah,
  storage,
} from './lib';
import {
  ALL_ORDER_STATUSES,
  BUYER,
  BUYER_ADDRESSES,
  CART,
  COURIERS,
  DEMO_PASSWORD,
  IMAGES,
  OrderSeed,
  ORDERS,
  PRODUCTS,
  SELLER,
  STORE,
  SUB_CATEGORIES,
} from './demo-data';

const DEFAULT_IMAGE_DIR = path.join(__dirname, 'images');
/** Sama dengan SERVICE_FEE di src/user/order/order.service.ts. */
const SERVICE_FEE = 1000;
const PAID_STATUSES = new Set([
  'PAID',
  'CONFIRM_SELLER',
  'PROSES_PENGERJAAN',
  'CONFIRM_USER',
  'CONFIRM_RECEIVED',
  'DELIVERY',
  'DITERIMA',
]);
const PAYMENT_STATUS: Record<string, string> = {
  UNPAID: 'pending',
  EXPIRED: 'expire',
  CANCELLED: 'cancel',
  FAILED: 'deny',
};

class Rollback extends Error {}

/* ───────────── Prompt gambar ───────────── */

function writePrompts(): string {
  const lines = [
    '# Prompt gambar data demo Flowera',
    '',
    'Buat setiap gambar dengan generator gambar pilihanmu, simpan di folder ini dengan nama file persis',
    'seperti di bawah (boleh .jpg, .png, atau .webp), lalu jalankan seeder. Seeder menolak berjalan bila',
    'ada file yang hilang, rasionya bukan 1:1, terlalu kecil, atau lebih dari 4 MB.',
    '',
    'Tips konsistensi: buat semua foto produk dalam satu sesi dengan gaya yang sama, cek tidak ada teks',
    'atau logo yang muncul, dan kompres ke JPEG kualitas ±85% (biasanya < 500 KB).',
    '',
  ];
  IMAGES.forEach((img, i) => {
    lines.push(`## ${i + 1}. \`${img.file}\``, '');
    lines.push(`- Dipakai untuk: ${img.usedFor}`);
    lines.push(`- Ukuran: ${img.size}`, '');
    lines.push('```text', img.prompt, '```', '');
  });
  fs.mkdirSync(DEFAULT_IMAGE_DIR, { recursive: true });
  const out = path.join(DEFAULT_IMAGE_DIR, 'PROMPTS.md');
  fs.writeFileSync(out, lines.join('\n'));
  return out;
}

/* ───────────── Helper ───────────── */

function hoursAgo(now: Date, h: number): Date {
  return new Date(now.getTime() - h * 3600_000);
}

function addHours(d: Date, h: number): Date {
  return new Date(d.getTime() + h * 3600_000);
}

/** Format nomor pesanan sama dengan checkout: FLW-YYYYMMDD-XXXXX. */
function orderNumber(created: Date, index: number): string {
  const ymd = `${created.getFullYear()}${String(created.getMonth() + 1).padStart(2, '0')}${String(
    created.getDate(),
  ).padStart(2, '0')}`;
  const suffix = parseInt(createHash('sha1').update(`flowera-demo-${index}`).digest('hex').slice(0, 10), 16)
    .toString(36)
    .toUpperCase()
    .padStart(5, '0')
    .slice(-5);
  return `FLW-${ymd}-${suffix}`;
}

function objectKey(prefix: string, name: string, img: LoadedImage | undefined): string {
  return `${prefix}/demo-${name}${img?.ext ?? '.jpg'}`;
}

/* ───────────── Seeder ───────────── */

interface Summary {
  orders: { number: string; status: string; created: Date; items: string; total: number; check: string }[];
  counts: Record<string, number>;
  purged: Record<string, number>;
}

async function seed(db: Db, keys: KeyMap, now: Date, opts: { withOrders: boolean; force: boolean }): Promise<Summary & { oldFiles: string[] }> {
  const counts: Record<string, number> = {};
  const bump = (t: string, n = 1) => (counts[t] = (counts[t] ?? 0) + n);

  // 1. Hapus data demo lama (berdasarkan email akun demo).
  const existing: { ID: number }[] = await db.query(
    `SELECT "ID" FROM "USERS" WHERE lower("EMAIL") = ANY($1)`,
    [[BUYER.email, SELLER.email]],
  );
  const existingIds = existing.map((r) => Number(r.ID));
  if (existingIds.length && !opts.force) {
    // Pesanan yang tidak dibuat seeder = dibuat manual lewat aplikasi.
    const manual: { n: number }[] = await db.query(
      `SELECT count(DISTINCT o."ID")::int AS n
       FROM "ORDER" o
       LEFT JOIN "PAYMENT_ORDER" p ON p."ORDER_ID" = o."ID"
       WHERE (o."USER_ID" = ANY($1) OR o."ID" IN (
               SELECT oi."ORDER_ID" FROM "ORDER_ITEM" oi
               JOIN "STORE" s ON s."ID" = oi."STORE_ID"
               JOIN "SELLER" se ON se."ID" = s."SELLER_ID"
               WHERE se."USER_ID" = ANY($1)))
         AND coalesce(p."PAYMENT_RESPONSE", '') NOT LIKE '%flowera-demo-seeder%'`,
      [existingIds],
    );
    if (manual[0].n > 0) {
      throw new Error(
        `Akun demo punya ${manual[0].n} pesanan yang dibuat manual; menjalankan ulang seeder akan ` +
          'menghapusnya. Tambahkan --force bila memang ingin menghapusnya.',
      );
    }
  }
  const purge = await purgeUsers(db, existingIds);

  // 2. Kategori: pakai yang ada, tambah sub-kategori yang belum ada.
  const subIds = new Map<string, number>();
  for (const [parentTitle, subs] of Object.entries(SUB_CATEGORIES)) {
    const parent: { ID: number }[] = await db.query(
      `SELECT "ID" FROM "PRODUCT_CATEGORIES" WHERE "TITLE" = $1 AND "DELETED_AT" IS NULL ORDER BY "ID" LIMIT 1`,
      [parentTitle],
    );
    const parentId = parent[0]
      ? Number(parent[0].ID)
      : (bump('PRODUCT_CATEGORIES'), await insert(db, 'PRODUCT_CATEGORIES', { TITLE: parentTitle }));
    for (const title of subs) {
      const found: { ID: number }[] = await db.query(
        `SELECT "ID" FROM "SUB_PRODUCT_CATEGORIES"
         WHERE "TITLE" = $1 AND "PRODUCT_CATEGORIES_ID" = $2 AND "DELETED_AT" IS NULL ORDER BY "ID" LIMIT 1`,
        [title, parentId],
      );
      const id = found[0]
        ? Number(found[0].ID)
        : (bump('SUB_PRODUCT_CATEGORIES'),
          await insert(db, 'SUB_PRODUCT_CATEGORIES', { TITLE: title, PRODUCT_CATEGORIES_ID: parentId }));
      subIds.set(`${parentTitle}/${title}`, id);
    }
  }

  // 3. Akun, profil, alamat.
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const accountCreated = hoursAgo(now, 60 * 24);
  const makeUser = async (u: typeof BUYER, avatarKey: string) => {
    const id = await insert(db, 'USERS', {
      NAME: u.name,
      EMAIL: u.email,
      PHONE_NUMBER: u.phone,
      PASSWORD: hash,
      AVATAR: avatarKey,
      CREATED_AT: accountCreated,
      UPDATED_AT: accountCreated,
    });
    const profileId = await insert(db, 'PROFILE', {
      USER_ID: id,
      BIRTH_PLACE: u.profile.birthPlace,
      BIRTH_DATE: u.profile.birthDate,
      GENDER: u.profile.gender,
      NO_HP: u.phone,
      CREATED_AT: accountCreated,
      UPDATED_AT: accountCreated,
    });
    bump('USERS');
    bump('PROFILE');
    return { id, profileId };
  };
  const buyer = await makeUser(BUYER, keys.buyerAvatar);
  const seller = await makeUser(SELLER, keys.sellerAvatar);

  const addressIds = {} as Record<keyof typeof BUYER_ADDRESSES, number>;
  for (const [key, a] of Object.entries(BUYER_ADDRESSES) as [keyof typeof BUYER_ADDRESSES, (typeof BUYER_ADDRESSES)[keyof typeof BUYER_ADDRESSES]][]) {
    addressIds[key] = await insert(db, 'ADDRESS', {
      PROFILE_ID: buyer.profileId,
      NAMA_PENERIMA: a.recipient,
      NO_HP: a.phone,
      ADDRESS: a.address,
      NOTE: a.note,
      PROVINCE_NAME: a.province,
      CITY_NAME: a.city,
      DISTRICT_NAME: a.district,
      SUBDISTRICT_NAME: a.subdistrict,
      ZIP_CODE: a.zip,
      SUBDISTRICT_ID: a.subdistrictId,
      CREATED_AT: accountCreated,
      UPDATED_AT: accountCreated,
    });
    bump('ADDRESS');
  }

  // 4. Seller + toko.
  const sellerId = await insert(db, 'SELLER', {
    USER_ID: seller.id,
    CREATED_AT: accountCreated,
    UPDATED_AT: accountCreated,
  });
  const storeId = await insert(db, 'STORE', {
    SELLER_ID: sellerId,
    NAME: STORE.name,
    SLUG: STORE.slug,
    LOGO: keys.storeLogo,
    ADDRESS: STORE.address,
    TYPE: STORE.type,
    DESCRIPTION: STORE.description,
    RATING: STORE.rating,
    CITY: STORE.city,
    PROVINCE_NAME: STORE.province,
    CITY_NAME: STORE.city,
    DISTRICT_NAME: STORE.district,
    SUBDISTRICT_NAME: STORE.subdistrict,
    ZIP_CODE: STORE.zip,
    SUBDISTRICT_ID: STORE.subdistrictId,
    PHONE_NUMBER: STORE.phone,
    EMAIL: STORE.email,
    DATEONLINELAST: now,
    CREATED_AT: accountCreated,
    UPDATED_AT: accountCreated,
  });
  bump('SELLER');
  bump('STORE');

  // 5. Produk, gambar, add-on.
  const productRows = new Map<string, { id: number; price: number; weight: number; image: string; addons: Map<string, { id: number; price: number }> }>();
  for (const [i, p] of PRODUCTS.entries()) {
    const created = hoursAgo(now, (45 - i) * 24);
    const subId = subIds.get(`${p.category}/${p.subCategory}`);
    if (!subId) throw new Error(`Sub-kategori ${p.category}/${p.subCategory} tidak ditemukan`);
    const id = await insert(db, 'PRODUCT', {
      NAME: p.name,
      SLUG: `${STORE.slug}-${p.key}`,
      DESCRIPTION: p.description,
      RATING: p.rating,
      IS_LIFE_FLOWER: p.fresh,
      PRICE: p.price,
      WEIGHT: p.weight,
      SUB_PRODUCT_CATEGORIES_ID: subId,
      STORE_ID: storeId,
      CREATED_AT: created,
      UPDATED_AT: created,
    });
    const image = `/${keys.products.get(p.key)}`;
    await insert(db, 'PRODUCT_IMAGE', {
      PRODUCT_ID: id,
      IMAGE_URL: image,
      IS_DEFAULT: true,
      CREATED_AT: created,
      UPDATED_AT: created,
    });
    const addons = new Map<string, { id: number; price: number }>();
    for (const a of p.addons) {
      const addonId = await insert(db, 'ADDON_PRODUCT', {
        PRODUCT_ID: id,
        TITLE: a.title,
        PRICE: a.price,
        CREATED_AT: created,
        UPDATED_AT: created,
      });
      addons.set(a.title, { id: addonId, price: a.price });
      bump('ADDON_PRODUCT');
    }
    productRows.set(p.key, { id, price: p.price, weight: p.weight, image, addons });
    bump('PRODUCT');
    bump('PRODUCT_IMAGE');
  }

  const resolveItem = (ref: { product: string; quantity: number; addons: string[] }) => {
    const prod = productRows.get(ref.product);
    if (!prod) throw new Error(`Produk ${ref.product} tidak ada`);
    const addons = ref.addons.map((title) => {
      const a = prod.addons.get(title);
      if (!a) throw new Error(`Add-on "${title}" bukan milik ${ref.product}`);
      return { id: a.id, name: title, price: a.price };
    });
    // Sama dengan calculateItems(): harga satuan = harga produk + total add-on.
    const unitPrice = prod.price + addons.reduce((s, a) => s + a.price, 0);
    return { prod, addons, unitPrice, subTotal: unitPrice * ref.quantity };
  };

  // 6. Pesanan (opsional, --with-orders).
  const orders: Summary['orders'] = [];
  for (const [index, o] of (opts.withOrders ? ORDERS : []).entries()) {
    orders.push(await insertOrder(db, o, index, now, buyer.id, storeId, addressIds, resolveItem, bump));
  }

  // 7. Keranjang buyer (opsional, ikut --with-orders).
  for (const ref of opts.withOrders ? CART : []) {
    const { prod, addons, unitPrice } = resolveItem(ref);
    await insert(db, 'CART', {
      USER_ID: buyer.id,
      PRODUCT_ID: prod.id,
      QUANTITY: ref.quantity,
      PRICE: unitPrice,
      SUB_TOTAL: unitPrice * ref.quantity,
      // Format snapshot sama dengan CartService: [{ id, name, price }].
      ADDON_PRODUCT: JSON.stringify(addons),
      CREATED_AT: hoursAgo(now, 1),
      UPDATED_AT: hoursAgo(now, 1),
    });
    bump('CART');
  }

  return { orders, counts, purged: purge.counts, oldFiles: purge.fileKeys };
}

async function insertOrder(
  db: Db,
  o: OrderSeed,
  index: number,
  now: Date,
  buyerId: number,
  storeId: number,
  addressIds: Record<string, number>,
  resolveItem: (ref: OrderSeed['items'][number]) => {
    prod: { id: number; weight: number; image: string };
    addons: { id: number; name: string; price: number }[];
    unitPrice: number;
    subTotal: number;
  },
  bump: (t: string, n?: number) => void,
): Promise<Summary['orders'][number]> {
  const created = hoursAgo(now, o.ageHours);
  const updated = o.lastUpdateHours > 0 ? addHours(created, o.lastUpdateHours) : created;
  if (updated > now) throw new Error(`Pesanan #${index + 1}: UPDATED_AT di masa depan`);

  const items = o.items.map((ref) => ({ ref, ...resolveItem(ref) }));
  const itemsTotal = items.reduce((s, it) => s + it.subTotal, 0);

  // Ongkir per toko (semua item satu toko): berat total dibulatkan ke atas per kg.
  const courier = COURIERS[o.courier];
  const weight = items.reduce((s, it) => s + it.prod.weight * it.ref.quantity, 0);
  const shippingCost = Math.max(1, Math.ceil(weight / 1000)) * courier.perKg;
  const total = itemsTotal + shippingCost + SERVICE_FEE;

  const number = orderNumber(created, index);
  const orderId = await insert(db, 'ORDER', {
    ORDER_NUMBER: number,
    STATUS: o.status,
    TOTAL: total,
    DISCOUNT: 0,
    ITEMS_TOTAL: itemsTotal,
    SHIPPING_TOTAL: shippingCost,
    IS_CUSTOMER_CONFIRMED: o.status === 'DITERIMA' ? 'CONFIRMED' : 'NOT_CONFIRMED',
    NOTE: o.note ?? null,
    USER_ID: buyerId,
    ADDRESS_ID: addressIds[o.address],
    CREATED_AT: created,
    UPDATED_AT: updated,
  });
  bump('ORDER');

  for (const it of items) {
    await insert(db, 'ORDER_ITEM', {
      ORDER_ID: orderId,
      PRODUCT_ID: it.prod.id,
      STORE_ID: storeId,
      QUANTITY: it.ref.quantity,
      PRICE: it.unitPrice,
      SUB_TOTAL: it.subTotal,
      DISCOUNT: 0,
      // Checkout menyimpan ongkir toko di setiap item toko tsb.
      COURIER_NAME: courier.name,
      COURIER_SERVICE: courier.service,
      SHIPPING_COST: shippingCost,
      SHIPPING_ETD: courier.etd,
      // Format sama dengan checkout mobile/web: [{ name, price }].
      ADDON_PRODUCT: it.addons.length ? JSON.stringify(it.addons.map((a) => ({ name: a.name, price: a.price }))) : null,
      STATUS: o.status === 'DITERIMA' ? 'DITERIMA' : 'PENDING',
      CREATED_AT: created,
      UPDATED_AT: updated,
    });
    bump('ORDER_ITEM');
  }

  const paid = PAID_STATUSES.has(o.status);
  const paymentStatus = paid ? 'settlement' : PAYMENT_STATUS[o.status];
  const paymentTime = paid ? addHours(created, (4 + (index % 5)) / 60) : null;
  await insert(db, 'PAYMENT_ORDER', {
    ORDER_ID: orderId,
    PAYMENT_GATEWAY: 'MIDTRANS',
    PAYMENT_METHOD: 'QRIS',
    STATUS: paymentStatus,
    TOTAL_PRICE: total,
    REFERENCE_ID: number,
    TRANSACTION_ID: randomUUID(),
    EXPIRED_PAYMENT_TIME: addHours(created, 0.25),
    PAYMENT_TIME: paymentTime,
    PAYMENT_RESPONSE: JSON.stringify({ source: 'flowera-demo-seeder', transaction_status: paymentStatus }),
    CREATED_AT: created,
    UPDATED_AT: paymentTime ?? (o.status === 'UNPAID' ? created : addHours(created, 0.25)),
  });
  bump('PAYMENT_ORDER');

  // Foto hasil rangkaian: penjual memotret produk yang sama (foto produk dipakai ulang).
  for (const proof of o.proofs ?? []) {
    const at = addHours(created, proof.atHours);
    const repliedAt = proof.repliedAfterHours ? addHours(at, proof.repliedAfterHours) : at;
    if (repliedAt > now) throw new Error(`Pesanan #${index + 1}: foto konfirmasi di masa depan`);
    await insert(db, 'ORDER_IMAGE_CONFIRMED', {
      ORDER_ID: orderId,
      USER_ID: buyerId,
      IMAGE_URL: items[0].prod.image,
      NOTE: proof.note,
      REPLY_NOTE: proof.reply ?? null,
      STATUS: proof.status,
      CREATED_AT: at,
      UPDATED_AT: repliedAt,
    });
    bump('ORDER_IMAGE_CONFIRMED');
  }

  const productNames = new Map(PRODUCTS.map((p) => [p.key, p.name]));
  return {
    number,
    status: o.status,
    created,
    items: items
      .map((it) => `${it.ref.quantity}× ${productNames.get(it.ref.product)}${it.addons.length ? ` (+${it.addons.length} add-on)` : ''}`)
      .join('; '),
    total,
    check: `${rupiah(itemsTotal)} + ongkir ${rupiah(shippingCost)} + layanan ${rupiah(SERVICE_FEE)}`,
  };
}

/* ───────────── Main ───────────── */

interface KeyMap {
  buyerAvatar: string;
  sellerAvatar: string;
  storeLogo: string;
  products: Map<string, string>;
}

function buildKeys(images: Map<string, LoadedImage>): KeyMap {
  return {
    // Format path mengikuti service masing-masing (avatar/logo tanpa "/").
    buyerAvatar: objectKey('avatars', 'buyer', images.get(BUYER.avatar)),
    sellerAvatar: objectKey('avatars', 'seller', images.get(SELLER.avatar)),
    storeLogo: objectKey('stores', STORE.slug, images.get(STORE.logo)),
    products: new Map(PRODUCTS.map((p) => [p.key, objectKey('products', p.key, images.get(p.image))])),
  };
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--prompts')) {
    console.log(`Prompt ditulis ke ${writePrompts()}`);
    return;
  }
  const dryRun = args.includes('--dry-run');
  const opts = { withOrders: args.includes('--with-orders'), force: args.includes('--force') };
  const imagesArg = args.indexOf('--images');
  const imageDir = imagesArg >= 0 && args[imagesArg + 1] ? path.resolve(args[imagesArg + 1]) : DEFAULT_IMAGE_DIR;

  // Cakupan status: setiap status sistem minimal satu pesanan.
  const missing = ALL_ORDER_STATUSES.filter((s) => !ORDERS.some((o) => o.status === s));
  if (missing.length) throw new Error(`Status tanpa pesanan: ${missing.join(', ')}`);

  let images = new Map<string, LoadedImage>();
  if (!dryRun) {
    const loaded = loadImages(imageDir, IMAGES);
    if (loaded.problems.length) {
      console.error(`Gambar belum lengkap/valid di ${imageDir}:`);
      loaded.problems.forEach((p) => console.error(`  ${p}`));
      console.error('\nTidak ada data yang diubah. Lihat images/PROMPTS.md (buat dengan --prompts).');
      process.exit(1);
    }
    images = loaded.images;
  }
  const keys = buildKeys(images);

  if (!dryRun) {
    const s3 = storage();
    const uploads: [string, LoadedImage][] = [
      [keys.buyerAvatar, images.get(BUYER.avatar)!],
      [keys.sellerAvatar, images.get(SELLER.avatar)!],
      [keys.storeLogo, images.get(STORE.logo)!],
      ...PRODUCTS.map((p): [string, LoadedImage] => [keys.products.get(p.key)!, images.get(p.image)!]),
    ];
    for (const [key, img] of uploads) await s3.put(key, img.buffer, img.mime);
    console.log(`Upload ${uploads.length} gambar ke storage selesai.`);
  }

  const now = new Date();
  const ds = await connect();
  let result: Awaited<ReturnType<typeof seed>> | null = null;
  try {
    await ds
      .transaction(async (m) => {
        result = await seed(m, keys, now, opts);
        if (dryRun) {
          // Uji idempotensi: seed kedua harus menghapus persis yang dibuat
          // seed pertama dan tidak membuat kategori ganda.
          const first = result;
          const second = await seed(m, keys, now, opts);
          const problems: string[] = [];
          for (const [table, n] of Object.entries(first.counts)) {
            if (table === 'SUB_PRODUCT_CATEGORIES') continue;
            if (second.purged[table] !== n) problems.push(`${table}: dibuat ${n}, dihapus ulang ${second.purged[table] ?? 0}`);
          }
          if (second.counts.SUB_PRODUCT_CATEGORIES) problems.push('sub-kategori dibuat ganda');
          const demoUsers: { n: number }[] = await m.query(
            `SELECT count(*)::int AS n FROM "USERS" WHERE lower("EMAIL") = ANY($1)`,
            [[BUYER.email, SELLER.email]],
          );
          if (demoUsers[0].n !== 2) problems.push(`akun demo: ${demoUsers[0].n}, harus 2`);
          if (problems.length) throw new Error(`Uji idempotensi gagal:\n  ${problems.join('\n  ')}`);
          console.log('Uji idempotensi (seed 2× dalam transaksi): OK, tidak ada data ganda.');
          throw new Rollback();
        }
      })
      .catch((e) => {
        if (!(e instanceof Rollback)) throw e;
      });
  } finally {
    await ds.destroy();
  }
  const r = result as Awaited<ReturnType<typeof seed>> | null;
  if (!r) throw new Error('Seeder tidak menghasilkan data');

  // File data demo lama yang tidak dipakai lagi (key berbeda, mis. ekstensi berubah).
  if (!dryRun) {
    const current = new Set([keys.buyerAvatar, keys.sellerAvatar, keys.storeLogo, ...keys.products.values()]);
    const stale = r.oldFiles.filter((k) => !current.has(k));
    const removed = await removeFiles(stale);
    if (stale.length) console.log(`File lama dihapus: ${removed.ok}/${stale.length}`);
  }

  console.log(dryRun ? '\nDRY RUN — semua perubahan di-ROLLBACK.\n' : '\nSeeder selesai.\n');
  if (Object.keys(r.purged).length) {
    console.log('Data demo lama yang dihapus:');
    console.table(r.purged);
  }
  console.log('Data dibuat:');
  console.table(r.counts);
  if (r.orders.length === 0) console.log('Pesanan: tidak dibuat (pakai --with-orders bila perlu).');
  else console.log('Pesanan:');
  if (r.orders.length) console.table(
    r.orders.map((o) => ({
      nomor: o.number,
      status: o.status,
      tanggal: o.created.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }),
      item: o.items,
      total: rupiah(o.total),
      rincian: o.check,
    })),
  );
  console.log(`Login pembeli : ${BUYER.email}`);
  console.log(`Login penjual : ${SELLER.email}`);
  console.log(`Password      : ${process.env.DEMO_PASSWORD ? '(dari env DEMO_PASSWORD)' : DEMO_PASSWORD}`);
}

main().catch((e) => {
  console.error('Seeder gagal:', e instanceof Error ? e.message : e);
  process.exit(1);
});
