import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { Roles } from 'src/guards/roles.decorator';
import { RolesGuard } from 'src/guards/roles.guard';

import { AddCartItemDto, UpdateCartItemDto } from './cart.dto';
import { CartService } from './cart.service';

/**
 * Keranjang pembeli. Semua respons berbentuk
 * `{ status: "success", data: { items, item_count, subtotal } }` — mutasi
 * mengembalikan isi keranjang terbaru supaya klien tidak perlu GET ulang.
 *
 *   GET    /api/user/cart          isi keranjang
 *   POST   /api/user/cart          { product_id, product_variant_id?, quantity?, addon_ids? }
 *   PATCH  /api/user/cart/:id      { quantity }
 *   DELETE /api/user/cart/:id      hapus satu baris
 *   DELETE /api/user/cart          kosongkan keranjang
 */
@Controller('user/cart')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('user')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  async getCart(@Req() req) {
    return this.wrap(await this.cartService.getCart(req.user.uid));
  }

  @Post()
  async addItem(@Req() req, @Body() dto: AddCartItemDto) {
    return this.wrap(await this.cartService.addItem(req.user.uid, dto), 'Produk ditambahkan ke keranjang');
  }

  @Patch(':id')
  async updateQuantity(
    @Req() req,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCartItemDto,
  ) {
    return this.wrap(await this.cartService.updateQuantity(req.user.uid, id, dto));
  }

  @Delete(':id')
  async removeItem(@Req() req, @Param('id', ParseIntPipe) id: number) {
    return this.wrap(await this.cartService.removeItem(req.user.uid, id), 'Item dihapus dari keranjang');
  }

  @Delete()
  async clear(@Req() req) {
    return this.wrap(await this.cartService.clear(req.user.uid), 'Keranjang dikosongkan');
  }

  private wrap<T>(data: T, message?: string) {
    return { status: 'success', ...(message ? { message } : {}), data };
  }
}
