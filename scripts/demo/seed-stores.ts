/**
 * Toko pendamping untuk demo: 4 penjual + toko, masing-masing satu produk, dan
 * 3 kategori baru, supaya daftar toko dan kategori tidak hanya berisi satu-dua
 * baris. Semua nama, kontak, dan alamat fiktif.
 *
 *   npx ts-node -r tsconfig-paths/register scripts/demo/seed-stores.ts            # uji, di-rollback
 *   npx ts-node -r tsconfig-paths/register scripts/demo/seed-stores.ts --confirm  # simpan
 *   npx ts-node -r tsconfig-paths/register scripts/demo/seed-stores.ts --remove [--confirm]
 *
 * Akun penjualnya memakai password acak yang tidak disimpan di mana pun, jadi
 * tidak bisa dipakai login. Data dari `seed-demo.ts` tidak disentuh.
 */
import { randomBytes } from 'crypto';
import * as path from 'path';
import * as bcrypt from 'bcrypt';
import {
  connect,
  Db,
  ids,
  insert,
  loadImages,
  purgeUsers,
  removeFiles,
  storage,
} from './lib';

const JAKARTA = {
  PROVINCE_NAME: 'Dki Jakarta',
  CITY_NAME: 'Kota Administrasi Jakarta Pusat',
  CITY: 'Kota Administrasi Jakarta Pusat',
  DISTRICT_NAME: 'Tanah Abang',
  SUBDISTRICT_NAME: 'Kebon Melati',
  ZIP_CODE: '10230',
  SUBDISTRICT_ID: '30248',
};
const BANDUNG = {
  PROVINCE_NAME: 'Jawa Barat',
  CITY_NAME: 'Kota Bandung',
  CITY: 'Kota Bandung',
  DISTRICT_NAME: 'Coblong',
  SUBDISTRICT_NAME: 'Lebak Siliwangi',
  ZIP_CODE: '40132',
  SUBDISTRICT_ID: '4919',
};

const STORES = [
  {
    owner: 'Sekar Larasati',
    email: 'taman.melati@flowera.id',
    phone: '081400002026',
    slug: 'taman-melati-florist',
    name: 'Taman Melati Florist',
    logo: 'toko-logo-taman-melati.jpg',
    rating: '4.8',
    address: 'Jl. Taman Hewan No. 8',
    region: BANDUNG,
    description:
      'Spesialis buket pengantin dan dekorasi pernikahan bernuansa lembut. Warna dan jenis bunga bisa disesuaikan dengan tema acara.',
    product: {
      name: 'Buket Pengantin Peony & Ranunculus',
      category: 'Bunga Pernikahan',
      sub: 'Buket Pengantin',
      price: 450000,
      weight: 1200,
      rating: '4.9',
      image: 'toko-buket-pengantin.jpg',
      description:
        'Rangkaian peony merah muda dan ranunculus putih untuk hari pernikahan. Dirangkai di hari pengiriman supaya kelopaknya mekar sempurna saat acara. Pesan paling lambat tiga hari sebelumnya.',
      addons: [
        ['Boutonniere Pengantin Pria', 45000],
        ['Kartu Ucapan Tulisan Tangan', 10000],
      ],
    },
  },
  {
    owner: 'Dimas Prasetyo',
    email: 'mawar.dago@flowera.id',
    phone: '081500002026',
    slug: 'mawar-dago',
    name: 'Mawar Dago',
    logo: 'toko-logo-mawar-dago.jpg',
    rating: '4.7',
    address: 'Jl. Sumur Bandung No. 21',
    region: BANDUNG,
    description:
      'Toko bunga khusus mawar di kawasan Dago. Menyediakan mawar lokal dan impor untuk kado, lamaran, dan makan malam romantis.',
    product: {
      name: 'Mawar Merah & Calla Lily Romantis',
      category: 'Hadiah Romantis',
      sub: 'Mawar Premium',
      price: 385000,
      weight: 1100,
      rating: '4.8',
      image: 'toko-mawar-malam.jpg',
      description:
        'Mawar merah tua dipadukan calla lily ungu gelap dengan pita satin hitam. Pilihan berkelas untuk lamaran, ulang tahun pernikahan, atau makan malam berdua.',
      addons: [
        ['Cokelat Batang Premium', 35000],
        ['Kartu Ucapan Tulisan Tangan', 10000],
      ],
    },
  },
  {
    owner: 'Anisa Rahmawati',
    email: 'kelopak.pagi@flowera.id',
    phone: '081600002026',
    slug: 'kelopak-pagi-studio',
    name: 'Kelopak Pagi Studio',
    logo: 'toko-logo-kelopak-pagi.jpg',
    rating: '4.8',
    address: 'Jl. Kebon Melati No. 32',
    region: JAKARTA,
    description:
      'Studio rangkaian vas untuk rumah, kafe, dan kantor. Setiap rangkaian datang lengkap dengan vas dan panduan perawatan.',
    product: {
      name: 'Vas Matahari & Delphinium Biru',
      category: 'Dekorasi Ruangan',
      sub: 'Vas Bunga',
      price: 320000,
      weight: 2500,
      rating: '4.7',
      image: 'toko-vas-matahari.jpg',
      description:
        'Bunga matahari dan delphinium biru dalam vas kaca bening. Tinggi rangkaian sekitar 45 cm, cocok untuk meja tamu atau resepsionis. Vas sudah termasuk.',
      addons: [
        ['Nutrisi Bunga Potong', 8000],
        ['Kartu Ucapan Tulisan Tangan', 10000],
      ],
    },
  },
  {
    owner: 'Bagas Wicaksono',
    email: 'serambi.lily@flowera.id',
    phone: '081700002026',
    slug: 'serambi-lily',
    name: 'Serambi Lily',
    logo: 'toko-logo-serambi-lily.jpg',
    rating: '4.6',
    address: 'Jl. Kebon Kacang IX No. 5',
    region: JAKARTA,
    description:
      'Penyedia lily potong segar untuk rumah, rumah ibadah, dan acara keluarga. Bunga dikirim setengah kuncup supaya tahan lebih lama.',
    product: {
      name: 'Lily Putih Segar 6 Tangkai',
      category: 'Bunga Segar',
      sub: 'Lily',
      price: 175000,
      weight: 800,
      rating: '4.7',
      image: 'toko-lily-putih.jpg',
      description:
        '6 tangkai lily putih segar berikut daunnya, dikirim setengah kuncup dan mekar bertahap selama 5 sampai 7 hari. Potong ujung tangkai dan ganti air setiap dua hari.',
      addons: [
        ['Vas Kaca Bening', 65000],
        ['Nutrisi Bunga Potong', 8000],
      ],
    },
  },
] as const;

const NEW_CATEGORIES = [
  'Bunga Pernikahan',
  'Hadiah Romantis',
  'Dekorasi Ruangan',
];
const EMAILS = STORES.map((s) => s.email);

const logoKey = (s: (typeof STORES)[number]) => `stores/demo-${s.logo}`;
const photoKey = (s: (typeof STORES)[number]) =>
  `products/demo-${s.product.image}`;

class Rollback extends Error {}

/** Pakai baris yang sudah ada, buat bila belum ada. */
async function findOrCreate(
  db: Db,
  table: string,
  values: Record<string, unknown>,
): Promise<number> {
  const cols = Object.keys(values);
  const found = await ids(
    db,
    `SELECT "ID" FROM "${table}" WHERE ${cols.map((c, i) => `"${c}" = $${i + 1}`).join(' AND ')}
     AND "DELETED_AT" IS NULL ORDER BY "ID" LIMIT 1`,
    Object.values(values),
  );
  return found[0] ?? insert(db, table, values);
}

async function seed(db: Db): Promise<void> {
  const existing = await ids(
    db,
    `SELECT "ID" FROM "USERS" WHERE lower("EMAIL") = ANY($1)`,
    [EMAILS],
  );
  if (existing.length)
    throw new Error('Toko pendamping sudah ada; jalankan --remove lebih dulu.');

  const now = Date.now();
  for (const [i, s] of STORES.entries()) {
    const at = new Date(now - (30 - i * 5) * 86_400_000);
    const times = { CREATED_AT: at, UPDATED_AT: at };
    const userId = await insert(db, 'USERS', {
      NAME: s.owner,
      EMAIL: s.email,
      PHONE_NUMBER: s.phone,
      PASSWORD: await bcrypt.hash(randomBytes(32).toString('hex'), 10),
      ...times,
    });
    await insert(db, 'PROFILE', { USER_ID: userId, NO_HP: s.phone, ...times });
    const sellerId = await insert(db, 'SELLER', { USER_ID: userId, ...times });
    const storeId = await insert(db, 'STORE', {
      SELLER_ID: sellerId,
      NAME: s.name,
      SLUG: s.slug,
      LOGO: logoKey(s),
      ADDRESS: s.address,
      TYPE: 'TOKO',
      DESCRIPTION: s.description,
      RATING: s.rating,
      PHONE_NUMBER: s.phone,
      EMAIL: s.email,
      DATEONLINELAST: at,
      ...s.region,
      ...times,
    });
    const p = s.product;
    const parentId = await findOrCreate(db, 'PRODUCT_CATEGORIES', {
      TITLE: p.category,
    });
    const subId = await findOrCreate(db, 'SUB_PRODUCT_CATEGORIES', {
      TITLE: p.sub,
      PRODUCT_CATEGORIES_ID: parentId,
    });
    const productId = await insert(db, 'PRODUCT', {
      NAME: p.name,
      SLUG: `${s.slug}-${path.parse(p.image).name}`,
      DESCRIPTION: p.description,
      RATING: p.rating,
      IS_LIFE_FLOWER: true,
      PRICE: p.price,
      WEIGHT: p.weight,
      SUB_PRODUCT_CATEGORIES_ID: subId,
      STORE_ID: storeId,
      ...times,
    });
    await insert(db, 'PRODUCT_IMAGE', {
      PRODUCT_ID: productId,
      IMAGE_URL: `/${photoKey(s)}`,
      IS_DEFAULT: true,
      ...times,
    });
    for (const [title, price] of p.addons) {
      await insert(db, 'ADDON_PRODUCT', {
        PRODUCT_ID: productId,
        TITLE: title,
        PRICE: price,
        ...times,
      });
    }
    console.log(
      `+ ${s.name}: toko ${storeId}, produk ${productId}, kategori ${p.category} (${parentId})`,
    );
  }
}

/** Hapus yang dibuat `seed()`. Menolak bila tokonya sudah menerima pesanan. */
async function remove(db: Db): Promise<string[]> {
  const users = await ids(
    db,
    `SELECT "ID" FROM "USERS" WHERE lower("EMAIL") = ANY($1)`,
    [EMAILS],
  );
  const orders = await ids(
    db,
    `SELECT DISTINCT oi."ORDER_ID" AS "ID" FROM "ORDER_ITEM" oi
     JOIN "STORE" s ON s."ID" = oi."STORE_ID" JOIN "SELLER" se ON se."ID" = s."SELLER_ID"
     WHERE se."USER_ID" = ANY($1)`,
    [users],
  );
  if (orders.length)
    throw new Error(`Batal: toko pendamping punya ${orders.length} pesanan.`);
  const purged = await purgeUsers(db, users);
  console.table(purged.counts);

  const parents = await ids(
    db,
    `SELECT "ID" FROM "PRODUCT_CATEGORIES" WHERE "TITLE" = ANY($1)`,
    [NEW_CATEGORIES],
  );
  await db.query(
    `DELETE FROM "SUB_PRODUCT_CATEGORIES" c WHERE "PRODUCT_CATEGORIES_ID" = ANY($1)
     AND NOT EXISTS (SELECT 1 FROM "PRODUCT" p WHERE p."SUB_PRODUCT_CATEGORIES_ID" = c."ID")`,
    [parents],
  );
  await db.query(
    `DELETE FROM "PRODUCT_CATEGORIES" c WHERE "ID" = ANY($1)
     AND NOT EXISTS (SELECT 1 FROM "SUB_PRODUCT_CATEGORIES" s WHERE s."PRODUCT_CATEGORIES_ID" = c."ID")`,
    [parents],
  );
  return purged.fileKeys;
}

async function main() {
  const confirm = process.argv.includes('--confirm');
  const removing = process.argv.includes('--remove');
  const { images, problems } = loadImages(
    path.join(__dirname, 'images'),
    STORES.flatMap((s) => [s.logo, s.product.image]).map((file) => ({
      file,
      ratio: 1,
      minSize: 512,
    })),
  );
  if (problems.length)
    throw new Error(`Gambar belum lengkap:\n  ${problems.join('\n  ')}`);

  if (confirm && !removing) {
    const s3 = storage();
    for (const s of STORES) {
      for (const [key, file] of [
        [logoKey(s), s.logo],
        [photoKey(s), s.product.image],
      ]) {
        const img = images.get(file)!;
        await s3.put(key, img.buffer, img.mime);
      }
    }
  }

  const ds = await connect();
  let files: string[] = [];
  try {
    await ds
      .transaction(async (m) => {
        if (removing) files = await remove(m);
        else {
          await seed(m);
          // Uji: hapus harus bersih dan bisa diisi ulang.
          if (!confirm) {
            await remove(m);
            await seed(m);
          }
        }
        if (!confirm) throw new Rollback();
      })
      .catch((e) => {
        if (!(e instanceof Rollback)) throw e;
      });
  } finally {
    await ds.destroy();
  }
  if (confirm && files.length) await removeFiles(files);
  console.log(
    confirm
      ? 'Selesai, data tersimpan.'
      : 'Uji selesai, semua perubahan dibatalkan.',
  );
}

main().catch((e) => {
  console.error('Gagal:', e instanceof Error ? e.message : e);
  process.exit(1);
});
