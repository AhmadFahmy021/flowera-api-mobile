/** Status transaksi Midtrans → status pesanan. */
const ORDER_STATUS_BY_TRANSACTION: Record<string, string> = {
  capture: 'PAID',
  settlement: 'PAID',
  pending: 'UNPAID',
  expire: 'EXPIRED',
  cancel: 'CANCELLED',
  deny: 'FAILED',
};

/** Gagal bayar yang masih bisa disusul pelunasan. */
const RETRYABLE_STATUSES = ['EXPIRED', 'FAILED'];

/**
 * Status pesanan setelah kabar dari Midtrans, atau `null` bila tidak berubah.
 *
 * Pembayaran hanya menentukan status selama pesanan belum dibayar. Sesudah
 * itu penjual dan pembeli yang memajukannya, sedangkan Midtrans tetap
 * menjawab "settlement" setiap kali ditanya. Kabar itu tidak boleh
 * memundurkan pesanan yang sudah dikerjakan atau dikirim.
 */
export function nextOrderStatus(
  current: string,
  transactionStatus: string | undefined,
): string | null {
  const next = ORDER_STATUS_BY_TRANSACTION[transactionStatus ?? ''];
  if (!next || next === current) return null;
  if (current === 'UNPAID') return next;
  if (next === 'PAID' && RETRYABLE_STATUSES.includes(current)) return next;
  return null;
}
