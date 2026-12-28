/**
 * Aturan tanggal booking (pesanan yang tiba pada tanggal tertentu).
 *
 * Semua tanggal berupa string `YYYY-MM-DD` menurut waktu Jakarta, sehingga
 * hasilnya tidak bergantung pada zona waktu server dan bisa dibandingkan
 * langsung sebagai teks.
 */

/** Hari yang dibutuhkan penjual untuk merangkai sebelum barang dikirim. */
export const BOOKING_PREPARATION_DAYS = 2;

/** Booking paling jauh sekian hari dari hari ini. */
export const BOOKING_MAX_DAYS = 90;

/** Dipakai bila kurir tidak memberi estimasi lama kirim. */
const DEFAULT_SHIPPING_DAYS = 3;

const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const jakartaDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const readableDate = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/** Tanggal di Jakarta untuk sebuah instan, `YYYY-MM-DD`. */
export function toJakartaDate(instant: Date): string {
  return jakartaDate.format(instant);
}

export function addDays(isoDate: string, days: number): string {
  const time = Date.parse(`${isoDate}T00:00:00Z`) + days * DAY_MS;
  return new Date(time).toISOString().slice(0, 10);
}

/** `2027-01-20` → `20 Januari 2027`. */
export function formatBookingDate(isoDate: string): string {
  return readableDate.format(new Date(`${isoDate}T00:00:00Z`));
}

/** Menolak format lain dan tanggal mustahil seperti `2027-02-30`. */
export function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

/**
 * Lama kirim terburuk dari teks kurir: `2-3 day` → 3, `6 JAM` → 1.
 * Angka terbesar yang dipakai supaya pesanan tidak telat.
 */
export function shippingDays(etd?: string | null): number {
  const numbers = (etd?.match(/\d+/g) ?? []).map(Number);
  if (numbers.length === 0) return DEFAULT_SHIPPING_DAYS;
  const longest = Math.max(...numbers);
  return /jam|hour/i.test(etd ?? '') ? Math.ceil(longest / 24) : longest;
}

export interface BookingSchedule {
  deliveryDate: string;
  /** Hari paling awal penjual boleh mulai merangkai. */
  workStartDate: string;
}

export type BookingResult =
  | { schedule: BookingSchedule; error?: undefined }
  | { schedule?: undefined; error: string };

/**
 * Memeriksa tanggal booking dan menghitung jadwal kerjanya. Pesanan dari
 * beberapa toko mengikuti kurir yang paling lama.
 */
export function planBooking(
  deliveryDate: unknown,
  etds: (string | null | undefined)[],
  now = new Date(),
): BookingResult {
  if (!isIsoDate(deliveryDate)) {
    return { error: 'Tanggal booking tidak valid.' };
  }

  const shipping = etds.length
    ? Math.max(...etds.map(shippingDays))
    : DEFAULT_SHIPPING_DAYS;
  const leadDays = shipping + BOOKING_PREPARATION_DAYS;
  const today = toJakartaDate(now);
  const earliest = addDays(today, leadDays);
  const latest = addDays(today, BOOKING_MAX_DAYS);

  if (deliveryDate < earliest) {
    return {
      error: `Tanggal booking paling cepat ${formatBookingDate(earliest)} untuk kurir yang dipilih.`,
    };
  }
  if (deliveryDate > latest) {
    return {
      error: `Tanggal booking paling jauh ${formatBookingDate(latest)}.`,
    };
  }

  return {
    schedule: {
      deliveryDate,
      workStartDate: addDays(deliveryDate, -leadDays),
    },
  };
}
