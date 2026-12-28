import {
  addDays,
  formatBookingDate,
  isIsoDate,
  planBooking,
  shippingDays,
  toJakartaDate,
} from './booking.helper';

// 28 Des 2026 pukul 09.00 WIB.
const NOW = new Date('2026-12-28T02:00:00Z');

describe('booking.helper', () => {
  it('memakai tanggal Jakarta, bukan UTC', () => {
    expect(toJakartaDate(new Date('2026-12-28T18:30:00Z'))).toBe('2026-12-29');
  });

  it('menjumlah hari melewati bulan, tahun, dan kabisat', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });

  it.each([
    ['1', 1],
    ['2-3 day', 3],
    ['1 - 2 HARI', 2],
    ['0 day', 0],
    ['6 JAM', 1],
    ['', 3],
    [undefined, 3],
  ])('lama kirim dari %p', (etd, days) => {
    expect(shippingDays(etd)).toBe(days);
  });

  it('menolak tanggal mustahil dan format lain', () => {
    expect(isIsoDate('2027-02-30')).toBe(false);
    expect(isIsoDate('20-01-2027')).toBe(false);
    expect(isIsoDate(20270120)).toBe(false);
    expect(isIsoDate('2027-01-20')).toBe(true);
  });

  it('menghitung hari mulai kerja: tiba - kirim - merangkai', () => {
    expect(planBooking('2027-01-20', ['1-2'], NOW).schedule).toEqual({
      deliveryDate: '2027-01-20',
      workStartDate: '2027-01-16',
    });
  });

  it('memakai kurir paling lama bila ada beberapa toko', () => {
    expect(planBooking('2027-01-20', ['1', '4-5'], NOW).schedule).toEqual({
      deliveryDate: '2027-01-20',
      workStartDate: '2027-01-13',
    });
  });

  it('menerima tepat di batas awal dan akhir', () => {
    expect(planBooking('2027-01-01', ['2'], NOW).schedule?.workStartDate).toBe(
      '2026-12-28',
    );
    expect(planBooking('2027-03-28', ['2'], NOW).error).toBeUndefined();
  });

  it('menolak yang terlalu cepat dan terlalu jauh', () => {
    expect(planBooking('2026-12-31', ['2'], NOW).error).toContain(
      '1 Januari 2027',
    );
    expect(planBooking('2027-03-29', ['2'], NOW).error).toContain(
      '28 Maret 2027',
    );
    expect(planBooking('besok', ['2'], NOW).error).toBeDefined();
  });

  it('menulis tanggal dalam bahasa Indonesia', () => {
    expect(formatBookingDate('2027-01-20')).toBe('20 Januari 2027');
  });
});
