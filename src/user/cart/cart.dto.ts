import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  Max,
  Min,
} from 'class-validator';

export const CART_MAX_QUANTITY = 99;

/** `POST /user/cart` — tambah produk (+varian/add-on) ke keranjang. */
export class AddCartItemDto {
  @Type(() => Number)
  @IsInt()
  @IsNotEmpty()
  product_id!: number;

  @Type(() => Number)
  @IsInt()
  @IsOptional()
  product_variant_id?: number | null;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(CART_MAX_QUANTITY)
  @IsOptional()
  quantity?: number;

  /** ID `ADDON_PRODUCT` milik produk ini; harga diambil dari database. */
  @IsArray()
  @IsInt({ each: true })
  @IsOptional()
  addon_ids?: number[];
}

/** `PATCH /user/cart/:id` — ubah jumlah satu baris keranjang. */
export class UpdateCartItemDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(CART_MAX_QUANTITY)
  quantity!: number;
}

/** Add-on yang disimpan di kolom `ADDON_PRODUCT` (JSON). */
export interface CartAddonSnapshot {
  id: number;
  name: string;
  price: number;
}
