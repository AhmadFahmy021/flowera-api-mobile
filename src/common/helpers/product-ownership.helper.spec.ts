import { NotFoundException } from '@nestjs/common';
import { assertOwnProduct, toEntityId } from './product-ownership.helper';

describe('toEntityId', () => {
  it('menerima angka dan teks angka', () => {
    expect(toEntityId(5)).toBe(5);
    expect(toEntityId('63')).toBe(63);
  });

  it.each([undefined, null, '', 'abc', NaN, 0, -1, 1.5, [], {}])(
    'menolak %p',
    (value) => expect(toEntityId(value)).toBeNull(),
  );
});

describe('assertOwnProduct', () => {
  const repo = (found: boolean) => ({ exists: jest.fn().mockResolvedValue(found) });

  it('mencari produk di toko penjual itu saja', async () => {
    const products = repo(true);
    await expect(assertOwnProduct(products as never, 3, '63')).resolves.toBe(63);
    expect(products.exists).toHaveBeenCalledWith({
      where: { id: 63, store: { seller: { id: 3 } } },
    });
  });

  it('menjawab 404 untuk produk toko lain', async () => {
    await expect(
      assertOwnProduct(repo(false) as never, 3, 63),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it.each([
    [undefined, 63],
    [3, undefined],
    [3, 'abc'],
  ])('tidak menyentuh database bila id kosong (%p, %p)', async (seller, id) => {
    const products = repo(true);
    await expect(
      assertOwnProduct(products as never, seller, id),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(products.exists).not.toHaveBeenCalled();
  });
});
