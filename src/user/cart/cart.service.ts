import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';

import { AddonProduct } from 'src/database/entities/addon-product.entity';
import { Cart } from 'src/database/entities/cart.entity';
import { Product } from 'src/database/entities/product.entity';
import { ProductImage } from 'src/database/entities/product-image.entity';
import { ProductVariant } from 'src/database/entities/product-variant.entity';

import {
  AddCartItemDto,
  CART_MAX_QUANTITY,
  CartAddonSnapshot,
  UpdateCartItemDto,
} from './cart.dto';

/** Satu baris keranjang seperti yang dikirim ke klien. */
export interface CartItemView {
  id: number;
  quantity: number;
  /** Harga satuan = harga produk/varian + total add-on (dari database). */
  price: number;
  sub_total: number;
  product: {
    id: number;
    name: string;
    slug: string;
    price: number;
    weight: number;
    image: string | null;
    store: { id: number; name: string } | null;
  };
  variant: { id: number; title: string; price: number } | null;
  addons: CartAddonSnapshot[];
}

export interface CartView {
  items: CartItemView[];
  item_count: number;
  subtotal: number;
}

/**
 * Keranjang pembeli (`CART`). Harga tidak pernah dipercaya dari klien:
 * harga produk, varian, dan add-on selalu dibaca ulang dari database, baik
 * saat item ditambahkan maupun setiap kali keranjang dimuat.
 *
 * Satu baris = kombinasi unik produk + varian + himpunan add-on; menambah
 * kombinasi yang sama menaikkan jumlah baris tersebut.
 */
@Injectable()
export class CartService {
  constructor(
    @InjectRepository(Cart)
    private readonly cartRepository: Repository<Cart>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(ProductVariant)
    private readonly variantRepository: Repository<ProductVariant>,
    @InjectRepository(AddonProduct)
    private readonly addonRepository: Repository<AddonProduct>,
  ) {}

  /* ───────────────────────── Read ───────────────────────── */

  async getCart(userId: number): Promise<CartView> {
    const rows = await this.cartRepository.find({
      where: { user_id: { id: userId } },
      relations: {
        product_id: { store: true, product_image: true },
        product_variant_id: true,
      },
      order: { id: 'ASC' },
    });

    // Produk yang sudah dihapus seller (soft delete) tidak ikut dimuat
    // relasinya; barisnya dibuang supaya tidak bisa di-checkout.
    const orphanIds = rows.filter((row) => !row.product_id).map((row) => row.id);
    if (orphanIds.length > 0) {
      await this.cartRepository.delete({ id: In(orphanIds) });
    }
    const live = rows.filter((row) => row.product_id);

    const addonIds = [
      ...new Set(live.flatMap((row) => this.parseAddons(row.addon_product).map((a) => a.id))),
    ];
    const addons = addonIds.length
      ? await this.addonRepository.find({
          where: { id: In(addonIds) },
          relations: { product: true },
        })
      : [];
    const addonById = new Map(addons.map((addon) => [addon.id, addon]));

    const items: CartItemView[] = [];
    for (const row of live) {
      const product = row.product_id;
      const variant = row.product_variant_id ?? null;

      // Add-on yang sudah dihapus/dipindah produk dibuang dari baris.
      const currentAddons: CartAddonSnapshot[] = this.parseAddons(row.addon_product)
        .map((snapshot) => addonById.get(snapshot.id))
        .filter((addon): addon is AddonProduct =>
          !!addon && addon.product?.id === product.id,
        )
        .map((addon) => ({ id: addon.id, name: addon.title, price: addon.price }));

      const price = this.unitPrice(product, variant, currentAddons);
      const subTotal = price * row.quantity;
      const addonJson = JSON.stringify(currentAddons);

      // Sinkronkan harga tersimpan bila harga di toko berubah.
      if (row.price !== price || row.subTotal !== subTotal || row.addon_product !== addonJson) {
        await this.cartRepository.update(
          { id: row.id },
          { price, subTotal, addon_product: addonJson },
        );
      }

      items.push({
        id: row.id,
        quantity: row.quantity,
        price,
        sub_total: subTotal,
        product: {
          id: product.id,
          name: product.name,
          slug: product.slug,
          price: product.price,
          weight: Number(product.weight) || 0,
          image: this.primaryImage(product.product_image as unknown as ProductImage[]),
          store: product.store ? { id: product.store.id, name: product.store.name } : null,
        },
        variant: variant
          ? { id: variant.id, title: variant.title, price: variant.price }
          : null,
        addons: currentAddons,
      });
    }

    return {
      items,
      item_count: items.reduce((sum, item) => sum + item.quantity, 0),
      subtotal: items.reduce((sum, item) => sum + item.sub_total, 0),
    };
  }

  /* ───────────────────────── Write ───────────────────────── */

  async addItem(userId: number, dto: AddCartItemDto): Promise<CartView> {
    const productId = this.requireId(dto?.product_id, 'product_id');
    const variantId =
      dto?.product_variant_id === undefined || dto?.product_variant_id === null
        ? null
        : this.requireId(dto.product_variant_id, 'product_variant_id');
    const quantity = this.requireQuantity(dto?.quantity ?? 1);
    const addonIds = this.requireIdList(dto?.addon_ids);

    const product = await this.productRepository.findOne({
      where: { id: productId },
      relations: { store: true },
    });
    if (!product) throw new NotFoundException('Product is not found');

    let variant: ProductVariant | null = null;
    if (variantId !== null) {
      variant = await this.variantRepository.findOne({
        where: { id: variantId, product: { id: productId } },
      });
      if (!variant) {
        throw new BadRequestException('Variant does not belong to this product');
      }
    }

    const addons = addonIds.length
      ? await this.addonRepository.find({
          where: { id: In(addonIds), product: { id: productId } },
          order: { id: 'ASC' },
        })
      : [];
    if (addons.length !== addonIds.length) {
      throw new BadRequestException('Add-on does not belong to this product');
    }
    const snapshot: CartAddonSnapshot[] = addons.map((addon) => ({
      id: addon.id,
      name: addon.title,
      price: addon.price,
    }));
    const price = this.unitPrice(product, variant, snapshot);

    // Gabungkan dengan baris yang kombinasinya sama.
    const candidates = await this.cartRepository.find({
      where: { user_id: { id: userId }, product_id: { id: productId } },
      relations: { product_variant_id: true },
    });
    const addonKey = this.addonKey(snapshot);
    const existing = candidates.find(
      (row) =>
        (row.product_variant_id?.id ?? null) === variantId &&
        this.addonKey(this.parseAddons(row.addon_product)) === addonKey,
    );

    if (existing) {
      const nextQuantity = Math.min(CART_MAX_QUANTITY, existing.quantity + quantity);
      await this.cartRepository.update(
        { id: existing.id },
        {
          quantity: nextQuantity,
          price,
          subTotal: price * nextQuantity,
          addon_product: JSON.stringify(snapshot),
        },
      );
    } else {
      await this.cartRepository.save(
        this.cartRepository.create({
          user_id: { id: userId },
          product_id: { id: productId },
          product_variant_id: variantId !== null ? { id: variantId } : null,
          quantity,
          price,
          subTotal: price * quantity,
          addon_product: JSON.stringify(snapshot),
        }),
      );
    }

    return this.getCart(userId);
  }

  async updateQuantity(
    userId: number,
    cartId: number,
    dto: UpdateCartItemDto,
  ): Promise<CartView> {
    const id = this.requireId(cartId, 'id');
    const quantity = this.requireQuantity(dto?.quantity);
    const row = await this.findOwned(userId, id);

    await this.cartRepository.update(
      { id: row.id },
      { quantity, subTotal: row.price * quantity },
    );

    return this.getCart(userId);
  }

  async removeItem(userId: number, cartId: number): Promise<CartView> {
    const row = await this.findOwned(userId, this.requireId(cartId, 'id'));
    await this.cartRepository.delete({ id: row.id });
    return this.getCart(userId);
  }

  async clear(userId: number): Promise<CartView> {
    await this.cartRepository.delete({ user_id: { id: userId } });
    return { items: [], item_count: 0, subtotal: 0 };
  }

  /* ───────────────────────── Helpers ───────────────────────── */

  private async findOwned(userId: number, cartId: number): Promise<Cart> {
    const row = await this.cartRepository.findOne({
      where: { id: cartId, user_id: { id: userId } },
    });
    if (!row) throw new NotFoundException('Cart item is not found');
    return row;
  }

  private unitPrice(
    product: Product,
    variant: ProductVariant | null,
    addons: CartAddonSnapshot[],
  ): number {
    const base = Number(variant ? variant.price : product.price) || 0;
    return base + addons.reduce((sum, addon) => sum + (Number(addon.price) || 0), 0);
  }

  private parseAddons(raw: string | null | undefined): CartAddonSnapshot[] {
    if (!raw) return [];
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((item) => item && Number.isInteger(Number(item.id)))
        .map((item) => ({
          id: Number(item.id),
          name: String(item.name ?? ''),
          price: Number(item.price) || 0,
        }));
    } catch {
      return [];
    }
  }

  private addonKey(addons: CartAddonSnapshot[]): string {
    return addons
      .map((addon) => addon.id)
      .sort((a, b) => a - b)
      .join(',');
  }

  private primaryImage(images?: ProductImage[] | null): string | null {
    if (!images || images.length === 0) return null;
    const primary = images.find((image) => Boolean(image.isDefault)) ?? images[0];
    return primary?.image_url ?? null;
  }

  private requireId(value: unknown, field: string): number {
    const id = Number(value);
    if (!Number.isInteger(id) || id <= 0) {
      throw new BadRequestException(`${field} must be a positive integer`);
    }
    return id;
  }

  private requireQuantity(value: unknown): number {
    const quantity = Number(value);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > CART_MAX_QUANTITY) {
      throw new BadRequestException(
        `quantity must be an integer between 1 and ${CART_MAX_QUANTITY}`,
      );
    }
    return quantity;
  }

  private requireIdList(value: unknown): number[] {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value)) {
      throw new BadRequestException('addon_ids must be an array');
    }
    return [...new Set(value.map((id) => this.requireId(id, 'addon_ids')))];
  }
}
