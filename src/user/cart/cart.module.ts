import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AddonProduct } from 'src/database/entities/addon-product.entity';
import { Cart } from 'src/database/entities/cart.entity';
import { Product } from 'src/database/entities/product.entity';
import { ProductVariant } from 'src/database/entities/product-variant.entity';
import { CommonModule } from 'src/common/common.module';
import { GuardsModule } from 'src/guards/guards.module';

import { CartController } from './cart.controller';
import { CartService } from './cart.service';

@Module({
  controllers: [CartController],
  providers: [CartService],
  imports: [
    TypeOrmModule.forFeature([Cart, Product, ProductVariant, AddonProduct]),
    CommonModule,
    GuardsModule,
  ],
})
export class CartModule {}
