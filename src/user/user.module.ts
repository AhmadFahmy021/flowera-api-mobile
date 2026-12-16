import { Module } from '@nestjs/common';
import { UserService } from './user.service';
import { UserController } from './user.controller';
import { HomeModule } from './home/home.module';
import { ProductModule } from './product/product.module';
import { ProfileModule } from './profile/profile.module';
import { AddressModule } from '../address/address.module';
import { CartModule } from './cart/cart.module';
  
@Module({
  controllers: [UserController],
  providers: [UserService],
  imports: [
    HomeModule,
    ProductModule,
    ProfileModule,
    AddressModule,
    CartModule,
  ]
})
export class UserModule {}

