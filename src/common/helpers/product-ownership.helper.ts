import { NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { Product } from '../../database/entities/product.entity';

/**
 * Id dari URL atau body sebagai bilangan bulat positif, atau `null`.
 *
 * TypeORM mengabaikan syarat `where` yang nilainya `undefined`, sehingga id
 * yang lupa dikirim bisa mengenai semua baris. Karena itu id wajib diperiksa
 * sebelum dipakai mencari atau menghapus.
 */
export function toEntityId(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null;
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/**
 * Produk hanya boleh diubah penjual pemilik tokonya. Produk toko lain
 * dijawab 404, sama seperti produk yang tidak ada.
 */
export async function assertOwnProduct(
  products: Repository<Product>,
  sellerId: unknown,
  productId: unknown,
): Promise<number> {
  const seller = toEntityId(sellerId);
  const id = toEntityId(productId);
  const owned =
    seller !== null &&
    id !== null &&
    (await products.exists({
      where: { id, store: { seller: { id: seller } } },
    }));
  if (!owned) throw new NotFoundException('Product is not found');
  return id;
}
