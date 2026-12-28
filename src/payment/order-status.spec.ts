import { nextOrderStatus } from './order-status';

describe('nextOrderStatus', () => {
  it.each([
    ['settlement', 'PAID'],
    ['capture', 'PAID'],
    ['expire', 'EXPIRED'],
    ['cancel', 'CANCELLED'],
    ['deny', 'FAILED'],
  ])('pesanan belum dibayar: %s menjadi %s', (transaction, expected) => {
    expect(nextOrderStatus('UNPAID', transaction)).toBe(expected);
  });

  it.each([
    'PAID',
    'CONFIRM_SELLER',
    'PROSES_PENGERJAAN',
    'CONFIRM_USER',
    'CONFIRM_RECEIVED',
    'DELIVERY',
    'DITERIMA',
    'CANCELLED',
  ])('pesanan %s tidak diubah kabar Midtrans apa pun', (current) => {
    for (const transaction of [
      'settlement',
      'capture',
      'pending',
      'expire',
      'cancel',
      'deny',
    ]) {
      expect(nextOrderStatus(current, transaction)).toBeNull();
    }
  });

  it('menerima pelunasan yang datang setelah gagal bayar', () => {
    expect(nextOrderStatus('EXPIRED', 'settlement')).toBe('PAID');
    expect(nextOrderStatus('FAILED', 'settlement')).toBe('PAID');
    expect(nextOrderStatus('EXPIRED', 'pending')).toBeNull();
  });

  it('mengabaikan status yang tidak dikenal', () => {
    expect(nextOrderStatus('UNPAID', undefined)).toBeNull();
    expect(nextOrderStatus('UNPAID', 'pending')).toBeNull();
    expect(nextOrderStatus('UNPAID', 'authorize')).toBeNull();
  });
});
