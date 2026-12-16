/**
 * Data demo Flowera (fiktif) untuk rekaman video promosi.
 * Semua nama, kontak, dan alamat rekaan; tidak mewakili orang/usaha nyata.
 */

export const DEMO_PASSWORD = process.env.DEMO_PASSWORD?.trim() || 'FloweraDemo2026';

/* ───────────── Akun ───────────── */

export const BUYER = {
  name: 'Nadia Kirana',
  email: 'pembeli.demo@flowera.id',
  phone: '081200002026',
  avatar: 'avatar-buyer.jpg',
  profile: { birthPlace: 'Bandung', birthDate: '2001-04-18', gender: 'perempuan' },
};

export const SELLER = {
  name: 'Raka Pradipta',
  email: 'penjual.demo@flowera.id',
  phone: '081300002026',
  avatar: 'avatar-seller.jpg',
  profile: { birthPlace: 'Jakarta', birthDate: '1995-09-02', gender: 'laki-laki' },
};

/** Wilayah dengan SUBDISTRICT_ID valid di RajaOngkir (dipakai hitung ongkir). */
const BANDUNG_LEBAK_SILIWANGI = {
  province: 'JAWA BARAT',
  city: 'BANDUNG',
  district: 'COBLONG',
  subdistrict: 'LEBAK SILIWANGI',
  zip: '40132',
  subdistrictId: '4919',
};

export const BUYER_ADDRESSES = {
  rumah: {
    recipient: 'Nadia Kirana',
    phone: BUYER.phone,
    address: 'Jl. Taman Sari No. 27, RT 03/RW 05 (pagar hijau)',
    note: 'Rumah',
    ...BANDUNG_LEBAK_SILIWANGI,
  },
  kantor: {
    recipient: 'Nadia Kirana (Resepsionis)',
    phone: BUYER.phone,
    address: 'Jl. Ganesha No. 15, Gedung Arunika Lt. 2',
    note: 'Kantor',
    ...BANDUNG_LEBAK_SILIWANGI,
  },
} as const;

export const STORE = {
  name: 'Kebun Senja Florist',
  slug: 'kebun-senja-florist',
  logo: 'store-logo.jpg',
  type: 'TOKO',
  phone: '02100002026',
  email: 'halo@kebunsenja.flowera.id',
  description:
    'Florist rumahan di Jakarta Pusat sejak 2019. Kami merangkai bunga segar pilihan setiap pagi ' +
    'untuk ulang tahun, wisuda, anniversary, dan dekorasi meja. Setiap pesanan difoto dulu sebelum ' +
    'dikirim supaya kamu bisa cek hasilnya.',
  address: 'Jl. Kebon Kacang Raya No. 14',
  rating: '4.9',
  city: 'Kota Administrasi Jakarta Pusat',
  province: 'Dki Jakarta',
  district: 'Tanah Abang',
  subdistrict: 'Kebon Melati',
  zip: '10230',
  subdistrictId: '30248',
};

/* ───────────── Kategori ───────────── */

/** Sub-kategori per kategori induk (dibuat bila belum ada, dicocokkan per judul). */
export const SUB_CATEGORIES: Record<string, string[]> = {
  'Bunga Segar': ['Mawar', 'Tulip', 'Lily', 'Rangkaian Meja'],
  Buket: ['Buket Ulang Tahun', 'Buket Wisuda', 'Buket Anniversary'],
};

/* ───────────── Produk ───────────── */

export interface AddonSeed {
  title: string;
  price: number;
}

export interface ProductSeed {
  key: string;
  name: string;
  category: string;
  subCategory: string;
  price: number;
  weight: number;
  fresh: boolean;
  /** Rating tampilan (tabel REVIEW unik per user, jadi tidak bisa diisi banyak ulasan). */
  rating: string;
  description: string;
  image: string;
  prompt: string;
  addons: AddonSeed[];
}

const ADDON = {
  kartu: { title: 'Kartu Ucapan Tulisan Tangan', price: 10000 },
  cokelat: { title: 'Cokelat Batang Premium', price: 35000 },
  boneka: { title: 'Boneka Beruang Mini', price: 45000 },
  bonekaToga: { title: 'Boneka Beruang Toga', price: 55000 },
  pita: { title: 'Pita Satin & Kertas Premium', price: 15000 },
  vas: { title: 'Vas Kaca Bening', price: 65000 },
  balon: { title: 'Balon Foil Bentuk Hati', price: 25000 },
  lampu: { title: 'Lampu Tumblr Hangat', price: 20000 },
  nutrisi: { title: 'Nutrisi Bunga Potong', price: 8000 },
} satisfies Record<string, AddonSeed>;

export const PRODUCTS: ProductSeed[] = [
  {
    key: 'mawar-merah-20',
    name: 'Mawar Merah Segar 20 Tangkai',
    category: 'Bunga Segar',
    subCategory: 'Mawar',
    price: 195000,
    weight: 900,
    fresh: true,
    rating: '4.9',
    description:
      '20 tangkai mawar merah lokal grade A dari kebun Lembang, dipotong pagi hari dan diikat ' +
      'rapi dengan daun salal. Panjang tangkai ±50 cm, cocok ditaruh di vas atau dijadikan ' +
      'kejutan sederhana. Tahan 5–7 hari dengan perawatan air bersih.',
    image: 'product-mawar-merah-20.jpg',
    prompt:
      'a hand-tied bunch of twenty fresh deep red roses with green salal leaves, stems wrapped in natural twine, lying diagonally',
    addons: [ADDON.kartu, ADDON.pita, ADDON.nutrisi],
  },
  {
    key: 'buket-mawar-pink',
    name: 'Buket Mawar Pink Pastel',
    category: 'Bunga Segar',
    subCategory: 'Mawar',
    price: 235000,
    weight: 800,
    fresh: true,
    rating: '4.8',
    description:
      'Buket 12 mawar pink pastel dipadukan dengan baby’s breath dan eucalyptus, dibungkus kertas ' +
      'korea warna nude. Manis dan lembut untuk sahabat, ibu, atau pasangan.',
    image: 'product-buket-mawar-pink.jpg',
    prompt:
      'a bouquet of twelve pastel pink roses with baby’s breath and silver dollar eucalyptus, wrapped in nude matte korean wrapping paper',
    addons: [ADDON.kartu, ADDON.cokelat, ADDON.boneka],
  },
  {
    key: 'buket-tulip-putih',
    name: 'Buket Tulip Putih',
    category: 'Bunga Segar',
    subCategory: 'Tulip',
    price: 425000,
    weight: 700,
    fresh: true,
    rating: '5.0',
    description:
      '10 tangkai tulip putih impor dengan sentuhan daun ruscus, dibungkus kertas putih gading dan ' +
      'pita satin. Tampil bersih dan elegan untuk ucapan terima kasih atau selamat.',
    image: 'product-buket-tulip-putih.jpg',
    prompt:
      'a bouquet of ten white tulips with ruscus greenery, wrapped in ivory paper and tied with a thin cream satin ribbon',
    addons: [ADDON.kartu, ADDON.vas, ADDON.pita],
  },
  {
    key: 'lily-casablanca',
    name: 'Lily Casablanca Segar 5 Tangkai',
    category: 'Bunga Segar',
    subCategory: 'Lily',
    price: 275000,
    weight: 1200,
    fresh: true,
    rating: '4.7',
    description:
      '5 tangkai lily casablanca putih dengan kuncup yang siap mekar dan aroma harum yang khas. ' +
      'Cocok untuk ruang tamu atau ucapan duka.',
    image: 'product-lily-casablanca.jpg',
    prompt:
      'five stems of white casablanca lilies with some open blooms and some buds, stamens removed, loosely arranged with their long green leaves',
    addons: [ADDON.vas, ADDON.kartu, ADDON.nutrisi],
  },
  {
    key: 'meja-hydrangea',
    name: 'Rangkaian Meja Hydrangea Biru',
    category: 'Bunga Segar',
    subCategory: 'Rangkaian Meja',
    price: 320000,
    weight: 1500,
    fresh: true,
    rating: '4.8',
    description:
      'Rangkaian meja hydrangea biru, mawar putih, dan eucalyptus dalam pot keramik putih. ' +
      'Siap dipajang di meja kerja, resepsionis, atau meja makan tanpa perlu dirangkai ulang.',
    image: 'product-meja-hydrangea.jpg',
    prompt:
      'a low table flower arrangement of blue hydrangea, white roses and eucalyptus in a round matte white ceramic pot',
    addons: [ADDON.kartu, ADDON.lampu],
  },
  {
    key: 'ultah-matahari',
    name: 'Buket Ulang Tahun Ceria Matahari',
    category: 'Buket',
    subCategory: 'Buket Ulang Tahun',
    price: 210000,
    weight: 900,
    fresh: true,
    rating: '4.9',
    description:
      'Tiga bunga matahari besar dengan gerbera oranye dan aster kuning, dibungkus kertas kraft. ' +
      'Warna cerah yang langsung bikin yang berulang tahun tersenyum.',
    image: 'product-ultah-matahari.jpg',
    prompt:
      'a cheerful bouquet of three large sunflowers with orange gerberas and small yellow asters, wrapped in brown kraft paper',
    addons: [ADDON.kartu, ADDON.balon, ADDON.cokelat, ADDON.boneka],
  },
  {
    key: 'ultah-gerbera',
    name: 'Buket Gerbera Warna-warni',
    category: 'Buket',
    subCategory: 'Buket Ulang Tahun',
    price: 165000,
    weight: 700,
    fresh: true,
    rating: '4.6',
    description:
      '9 gerbera dengan warna pink, kuning, oranye, dan merah dipadu daun pakis. Ringkas, ' +
      'ceria, dan ramah di kantong untuk kado ulang tahun teman kantor.',
    image: 'product-ultah-gerbera.jpg',
    prompt:
      'a compact round bouquet of nine gerbera daisies in pink, yellow, orange and red with leatherleaf fern, wrapped in white paper with pastel pink inner layer',
    addons: [ADDON.kartu, ADDON.balon, ADDON.cokelat],
  },
  {
    key: 'wisuda-matahari',
    name: 'Buket Wisuda Matahari & Baby’s Breath',
    category: 'Buket',
    subCategory: 'Buket Wisuda',
    price: 185000,
    weight: 800,
    fresh: true,
    rating: '4.9',
    description:
      'Satu bunga matahari besar dikelilingi baby’s breath putih yang rimbun, dibungkus kertas ' +
      'hitam doff dengan pita emas. Favorit untuk momen wisuda dan foto bersama.',
    image: 'product-wisuda-matahari.jpg',
    prompt:
      'a graduation bouquet with one large sunflower surrounded by abundant white baby’s breath, wrapped in matte black paper with a thin gold ribbon',
    addons: [ADDON.bonekaToga, ADDON.kartu, ADDON.lampu],
  },
  {
    key: 'wisuda-mawar-putih',
    name: 'Buket Wisuda Mawar Putih Elegan',
    category: 'Buket',
    subCategory: 'Buket Wisuda',
    price: 225000,
    weight: 800,
    fresh: true,
    rating: '4.8',
    description:
      '10 mawar putih dengan aksen lisianthus dan eucalyptus, dibungkus kertas abu-abu muda. ' +
      'Kalem dan elegan untuk wisudawan yang suka gaya minimalis.',
    image: 'product-wisuda-mawar-putih.jpg',
    prompt:
      'an elegant bouquet of ten white roses with white lisianthus and eucalyptus, wrapped in light grey matte paper with a white ribbon',
    addons: [ADDON.bonekaToga, ADDON.kartu, ADDON.cokelat],
  },
  {
    key: 'anniversary-50',
    name: 'Buket Anniversary Mawar Merah 50 Tangkai',
    category: 'Buket',
    subCategory: 'Buket Anniversary',
    price: 650000,
    weight: 2500,
    fresh: true,
    rating: '5.0',
    description:
      'Buket besar 50 mawar merah premium tersusun membulat, dibungkus kertas hitam dan pita ' +
      'merah marun. Pernyataan cinta yang tak terlupakan untuk anniversary atau lamaran.',
    image: 'product-anniversary-50.jpg',
    prompt:
      'a large round dome bouquet of fifty premium red roses tightly arranged, wrapped in matte black paper with a deep maroon satin ribbon',
    addons: [ADDON.kartu, ADDON.cokelat, ADDON.lampu, ADDON.boneka],
  },
];

/* ───────────── Pesanan ───────────── */

export type OrderStatus =
  | 'UNPAID'
  | 'PAID'
  | 'CONFIRM_SELLER'
  | 'PROSES_PENGERJAAN'
  | 'CONFIRM_USER'
  | 'CONFIRM_RECEIVED'
  | 'DELIVERY'
  | 'DITERIMA'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'FAILED';

export const ALL_ORDER_STATUSES: OrderStatus[] = [
  'UNPAID',
  'PAID',
  'CONFIRM_SELLER',
  'PROSES_PENGERJAAN',
  'CONFIRM_USER',
  'CONFIRM_RECEIVED',
  'DELIVERY',
  'DITERIMA',
  'EXPIRED',
  'CANCELLED',
  'FAILED',
];

export interface Courier {
  name: string;
  service: string;
  perKg: number;
  etd: string;
}

/** Tarif contoh Jakarta Pusat → Bandung per kg (dibulatkan ke atas per kg). */
export const COURIERS = {
  jne: { name: 'Jalur Nugraha Ekakurir (JNE)', service: 'REG', perKg: 12000, etd: '2-3 day' },
  sicepat: { name: 'SiCepat Express (SICEPAT)', service: 'REG', perKg: 11000, etd: '1-2 day' },
  jnt: { name: 'J&T Express (J&T)', service: 'EZ', perKg: 11500, etd: '2-3 day' },
  pos: { name: 'POS Indonesia (POS)', service: 'Pos Reguler', perKg: 10000, etd: '3 day' },
} satisfies Record<string, Courier>;

export interface ProofSeed {
  status: 'PENDING' | 'CONFIRMED' | 'REJECTED';
  /** Catatan penjual saat mengunggah foto. */
  note: string;
  /** Balasan pembeli (kosong bila masih PENDING). */
  reply?: string;
  /** Jam setelah pesanan dibuat. */
  atHours: number;
  /** Jam setelah foto diunggah saat pembeli membalas. */
  repliedAfterHours?: number;
}

export interface OrderSeed {
  status: OrderStatus;
  /** Berapa lama sebelum seeder dijalankan pesanan dibuat. */
  ageHours: number;
  /** Jam setelah dibuat saat status terakhir tercapai (UPDATED_AT). */
  lastUpdateHours: number;
  address: keyof typeof BUYER_ADDRESSES;
  courier: keyof typeof COURIERS;
  note?: string;
  items: { product: string; quantity: number; addons: string[] }[];
  proofs?: ProofSeed[];
}

const SELLER_PROOF_NOTE = 'Pesanan kakak sudah jadi, mohon dicek fotonya ya 🌷';

export const ORDERS: OrderSeed[] = [
  {
    status: 'DITERIMA',
    ageHours: 27 * 24 + 5,
    lastUpdateHours: 76,
    address: 'rumah',
    courier: 'sicepat',
    note: 'Untuk anniversary ke-5. Tolong kartunya tulis: "Terima kasih sudah selalu ada."',
    items: [
      {
        product: 'anniversary-50',
        quantity: 1,
        addons: ['Kartu Ucapan Tulisan Tangan', 'Cokelat Batang Premium', 'Lampu Tumblr Hangat'],
      },
    ],
    proofs: [
      { status: 'CONFIRMED', note: SELLER_PROOF_NOTE, reply: 'Cantik banget, sesuai ekspektasi! Lanjut kirim ya.', atHours: 22, repliedAfterHours: 1 },
    ],
  },
  {
    status: 'DITERIMA',
    ageHours: 23 * 24 + 2,
    lastUpdateHours: 70,
    address: 'kantor',
    courier: 'jne',
    note: 'Untuk wisuda adik kembar, mohon dikirim sebelum Sabtu.',
    items: [
      { product: 'wisuda-matahari', quantity: 2, addons: ['Boneka Beruang Toga', 'Kartu Ucapan Tulisan Tangan'] },
    ],
    proofs: [
      { status: 'REJECTED', note: SELLER_PROOF_NOTE, reply: 'Pitanya bisa diganti warna emas yang lebih lebar?', atHours: 20, repliedAfterHours: 1 },
      { status: 'CONFIRMED', note: 'Pita sudah diganti emas lebar ya kak 🙏', reply: 'Sip, sudah pas. Terima kasih!', atHours: 26, repliedAfterHours: 2 },
    ],
  },
  {
    status: 'EXPIRED',
    ageHours: 20 * 24 + 9,
    lastUpdateHours: 0.25,
    address: 'rumah',
    courier: 'jne',
    items: [{ product: 'lily-casablanca', quantity: 1, addons: ['Vas Kaca Bening'] }],
  },
  {
    status: 'CANCELLED',
    ageHours: 17 * 24 + 4,
    lastUpdateHours: 0.1,
    address: 'kantor',
    courier: 'jnt',
    note: 'Untuk ucapan terima kasih ke klien.',
    items: [{ product: 'buket-tulip-putih', quantity: 1, addons: ['Kartu Ucapan Tulisan Tangan'] }],
  },
  {
    status: 'FAILED',
    ageHours: 14 * 24 + 7,
    lastUpdateHours: 0.05,
    address: 'kantor',
    courier: 'pos',
    items: [{ product: 'meja-hydrangea', quantity: 1, addons: [] }],
  },
  {
    status: 'DELIVERY',
    ageHours: 4 * 24 + 3,
    lastUpdateHours: 50,
    address: 'rumah',
    courier: 'sicepat',
    note: 'Kejutan ulang tahun untuk Mama, jangan sampai ketahuan ya 🤫',
    items: [
      { product: 'ultah-matahari', quantity: 1, addons: ['Balon Foil Bentuk Hati', 'Kartu Ucapan Tulisan Tangan'] },
      { product: 'ultah-gerbera', quantity: 1, addons: [] },
    ],
    proofs: [
      { status: 'CONFIRMED', note: SELLER_PROOF_NOTE, reply: 'Warnanya ceria banget, suka!', atHours: 26, repliedAfterHours: 3 },
    ],
  },
  {
    status: 'CONFIRM_RECEIVED',
    ageHours: 3 * 24 + 1,
    lastUpdateHours: 30,
    address: 'rumah',
    courier: 'jne',
    items: [
      { product: 'mawar-merah-20', quantity: 1, addons: ['Pita Satin & Kertas Premium', 'Nutrisi Bunga Potong'] },
    ],
    proofs: [
      { status: 'CONFIRMED', note: SELLER_PROOF_NOTE, reply: 'Mawarnya segar, oke kirim kak.', atHours: 28, repliedAfterHours: 2 },
    ],
  },
  {
    status: 'CONFIRM_USER',
    ageHours: 2 * 24 + 6,
    lastUpdateHours: 30,
    address: 'kantor',
    courier: 'jne',
    note: 'Untuk wisuda teman kantor.',
    items: [{ product: 'wisuda-mawar-putih', quantity: 1, addons: ['Boneka Beruang Toga'] }],
    proofs: [
      { status: 'REJECTED', note: SELLER_PROOF_NOTE, reply: 'Kertasnya bisa diganti abu-abu yang lebih muda?', atHours: 22, repliedAfterHours: 2 },
      { status: 'PENDING', note: 'Kertas sudah diganti abu-abu muda ya kak, mohon dicek lagi 🙏', atHours: 30 },
    ],
  },
  {
    status: 'PROSES_PENGERJAAN',
    ageHours: 30,
    lastUpdateHours: 6,
    address: 'rumah',
    courier: 'sicepat',
    note: 'Satu untuk Mama, satu untuk Tante. Kartunya dibedakan ya.',
    items: [
      { product: 'buket-mawar-pink', quantity: 2, addons: ['Kartu Ucapan Tulisan Tangan', 'Cokelat Batang Premium'] },
    ],
  },
  {
    status: 'CONFIRM_SELLER',
    ageHours: 20,
    lastUpdateHours: 2,
    address: 'kantor',
    courier: 'jnt',
    items: [
      { product: 'buket-tulip-putih', quantity: 1, addons: ['Vas Kaca Bening', 'Kartu Ucapan Tulisan Tangan'] },
    ],
  },
  {
    status: 'PAID',
    ageHours: 5,
    lastUpdateHours: 0.1,
    address: 'kantor',
    courier: 'jne',
    note: 'Untuk 3 rekan tim yang ulang tahun bulan ini.',
    items: [{ product: 'ultah-gerbera', quantity: 3, addons: ['Kartu Ucapan Tulisan Tangan'] }],
  },
  {
    status: 'UNPAID',
    ageHours: 0.05,
    lastUpdateHours: 0,
    address: 'rumah',
    courier: 'sicepat',
    items: [{ product: 'meja-hydrangea', quantity: 1, addons: ['Lampu Tumblr Hangat'] }],
  },
];

/** Keranjang buyer supaya layar keranjang tidak kosong di video. */
export const CART: { product: string; quantity: number; addons: string[] }[] = [
  { product: 'buket-mawar-pink', quantity: 1, addons: ['Kartu Ucapan Tulisan Tangan'] },
  { product: 'lily-casablanca', quantity: 1, addons: [] },
];

/* ───────────── Gambar ───────────── */

export const PRODUCT_PHOTO_STYLE =
  'Professional e-commerce product photograph for a florist app. Subject centered with generous ' +
  'margin, shot at a 45-degree eye-level angle. Soft natural window light from the left with gentle ' +
  'shadows. Seamless warm off-white background (#F6F1EC) with a subtle surface reflection. ' +
  'Realistic fresh flowers with natural petal texture, true-to-life colors, shallow depth of field. ' +
  'Square 1:1 composition, 1200x1200 px. No text, no letters, no watermark, no logos or brand ' +
  'names, no people, no hands.';

export interface ImageSeed {
  file: string;
  ratio: number;
  minSize: number;
  size: string;
  usedFor: string;
  prompt: string;
}

export const IMAGES: ImageSeed[] = [
  {
    file: BUYER.avatar,
    ratio: 1,
    minSize: 400,
    size: '800x800 (1:1)',
    usedFor: 'Foto profil pembeli (ditampilkan bulat)',
    prompt:
      'Realistic head-and-shoulders portrait photo of a fictional Indonesian woman in her mid-twenties, ' +
      'friendly natural smile, shoulder-length black hair, wearing a soft sage green blouse. Soft daylight, ' +
      'blurred warm cafe background. Face centered so it crops well into a circle. Square 1:1, 800x800 px. ' +
      'Not a real person or celebrity, no text, no watermark.',
  },
  {
    file: SELLER.avatar,
    ratio: 1,
    minSize: 400,
    size: '800x800 (1:1)',
    usedFor: 'Foto profil penjual (ditampilkan bulat)',
    prompt:
      'Realistic head-and-shoulders portrait photo of a fictional Indonesian man around thirty, warm smile, ' +
      'short neat black hair, wearing a beige linen apron over a white t-shirt, standing in a bright flower ' +
      'shop with blurred buckets of flowers behind him. Face centered so it crops well into a circle. ' +
      'Square 1:1, 800x800 px. Not a real person or celebrity, no text, no watermark.',
  },
  {
    file: STORE.logo,
    ratio: 1,
    minSize: 400,
    size: '800x800 (1:1)',
    usedFor: 'Logo toko Kebun Senja Florist (ditampilkan kotak/bulat kecil)',
    prompt:
      'Minimal flat vector-style logo mark for a florist: a single stylized tulip blooming in front of a ' +
      'half setting sun, drawn with simple rounded shapes in dusty rose (#8C4A5C) and sage green (#3A6847) ' +
      'on a solid cream background (#FFF8F7). Centered with wide padding so it fits inside a circle. ' +
      'Icon only — absolutely no letters, words or text. Square 1:1, 800x800 px, no watermark.',
  },
  ...PRODUCTS.map((p) => ({
    file: p.image,
    ratio: 1,
    minSize: 800,
    size: '1200x1200 (1:1)',
    usedFor: `Foto produk "${p.name}"`,
    prompt: `${p.prompt.charAt(0).toUpperCase()}${p.prompt.slice(1)}. ${PRODUCT_PHOTO_STYLE}`,
  })),
];
