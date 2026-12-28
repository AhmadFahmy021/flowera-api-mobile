import { buildOrderMessages } from './order-messages';

const ctx = { orderNumber: 'FLW-1', storeName: 'Toko', buyerName: 'Alya' };

describe('buildOrderMessages', () => {
  it('pesanan biasa tidak menyebut booking', () => {
    const seller = buildOrderMessages('PAID', ctx)[1];
    expect(seller.title).toBe('Pesanan baru masuk');
  });

  it('booking baru menyebut tanggal acaranya ke penjual', () => {
    const seller = buildOrderMessages('PAID', {
      ...ctx,
      deliveryDate: '2027-01-20',
    })[1];
    expect(seller.title).toBe('Booking baru masuk');
    expect(seller.body).toContain('20 Januari 2027');
  });

  it('pengingat dikirim ke penjual dan pembeli', () => {
    const messages = buildOrderMessages('BOOKING_REMINDER', {
      ...ctx,
      deliveryDate: '2027-01-20',
    });
    expect(messages.map((m) => m.audience)).toEqual(['seller', 'buyer']);
    expect(messages.every((m) => m.body.includes('20 Januari 2027'))).toBe(
      true,
    );
  });
});
