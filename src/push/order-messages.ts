/**
 * Teks notifikasi status pesanan, dipisah dari service supaya mudah dibaca
 * dan diuji tanpa database.
 *
 * Setiap event menghasilkan pesan untuk pembeli dan/atau penjual. Event sama
 * dengan status ORDER yang baru, kecuali `REVISION_REQUESTED` (pembeli menolak
 * foto hasil → status kembali ke PROSES_PENGERJAAN, tapi yang perlu tahu
 * justru penjual).
 */

export const ORDER_PUSH_EVENTS = [
  'PAID',
  'CONFIRM_SELLER',
  'PROSES_PENGERJAAN',
  'REVISION_REQUESTED',
  'CONFIRM_USER',
  'CONFIRM_RECEIVED',
  'DELIVERY',
  'DITERIMA',
  'EXPIRED',
  'CANCELLED',
  'FAILED',
] as const;

export type OrderPushEvent = (typeof ORDER_PUSH_EVENTS)[number];

export type OrderPushAudience = 'buyer' | 'seller';

export interface OrderMessageContext {
  orderNumber: string;
  storeName: string;
  buyerName: string;
  /** Catatan revisi dari pembeli (REVISION_REQUESTED). */
  note?: string | null;
}

export interface OrderPushMessage {
  audience: OrderPushAudience;
  title: string;
  body: string;
}

export function isOrderPushEvent(value: unknown): value is OrderPushEvent {
  return (
    typeof value === 'string' &&
    (ORDER_PUSH_EVENTS as readonly string[]).includes(value)
  );
}

/** Path Expo Router yang dibuka saat notifikasi di-tap. */
export function orderUrlFor(
  audience: OrderPushAudience,
  orderId: number,
): string {
  return audience === 'seller'
    ? `/seller/order/${orderId}`
    : `/order/${orderId}`;
}

export function buildOrderMessages(
  event: OrderPushEvent,
  ctx: OrderMessageContext,
): OrderPushMessage[] {
  const no = ctx.orderNumber;
  const store = ctx.storeName || 'Penjual';
  const buyer = ctx.buyerName || 'Pembeli';

  switch (event) {
    case 'PAID':
      return [
        {
          audience: 'buyer',
          title: 'Pembayaran berhasil',
          body: `Pembayaran pesanan ${no} sudah diterima. Menunggu konfirmasi dari ${store}.`,
        },
        {
          audience: 'seller',
          title: 'Pesanan baru masuk',
          body: `Pesanan ${no} dari ${buyer} sudah dibayar. Segera konfirmasi pesanannya.`,
        },
      ];
    case 'CONFIRM_SELLER':
      return [
        {
          audience: 'buyer',
          title: 'Pesanan dikonfirmasi penjual',
          body: `${store} sudah mengonfirmasi pesanan ${no}.`,
        },
      ];
    case 'PROSES_PENGERJAAN':
      return [
        {
          audience: 'buyer',
          title: 'Pesanan sedang dikerjakan',
          body: `${store} sedang merangkai pesanan ${no}.`,
        },
      ];
    case 'REVISION_REQUESTED': {
      const note = ctx.note?.trim();
      return [
        {
          audience: 'seller',
          title: 'Pembeli meminta revisi',
          body: note
            ? `Foto hasil pesanan ${no} belum disetujui: "${note}"`
            : `Foto hasil pesanan ${no} belum disetujui. Cek catatan pembeli.`,
        },
      ];
    }
    case 'CONFIRM_USER':
      return [
        {
          audience: 'buyer',
          title: 'Cek hasil pesananmu',
          body: `${store} mengirim foto hasil pesanan ${no}. Setujui atau minta revisi.`,
        },
      ];
    case 'CONFIRM_RECEIVED':
      return [
        {
          audience: 'seller',
          title: 'Hasil disetujui pembeli',
          body: `${buyer} menyetujui hasil pesanan ${no}. Pesanan siap dikirim.`,
        },
      ];
    case 'DELIVERY':
      return [
        {
          audience: 'buyer',
          title: 'Pesanan sedang dikirim',
          body: `Pesanan ${no} dalam perjalanan. Konfirmasi setelah pesanan sampai.`,
        },
      ];
    case 'DITERIMA':
      return [
        {
          audience: 'seller',
          title: 'Pesanan selesai',
          body: `${buyer} sudah menerima pesanan ${no}.`,
        },
      ];
    case 'EXPIRED':
      return [
        {
          audience: 'buyer',
          title: 'Pembayaran kedaluwarsa',
          body: `Batas waktu pembayaran pesanan ${no} sudah lewat.`,
        },
      ];
    case 'CANCELLED':
      return [
        {
          audience: 'buyer',
          title: 'Pesanan dibatalkan',
          body: `Pembayaran pesanan ${no} dibatalkan.`,
        },
      ];
    case 'FAILED':
      return [
        {
          audience: 'buyer',
          title: 'Pembayaran gagal',
          body: `Pembayaran pesanan ${no} ditolak. Silakan buat pesanan baru.`,
        },
      ];
  }
}
