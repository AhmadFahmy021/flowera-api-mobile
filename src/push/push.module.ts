import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Order } from 'src/database/entities/order.entity';
import { PushToken } from 'src/database/entities/push-token.entity';
import { GuardsModule } from 'src/guards/guards.module';

import { OrderNotificationService } from './order-notification.service';
import { PushTokenController } from './push.controller';
import { PushService } from './push.service';

@Module({
  imports: [TypeOrmModule.forFeature([PushToken, Order]), GuardsModule],
  controllers: [PushTokenController],
  providers: [PushService, OrderNotificationService],
  exports: [PushService, OrderNotificationService],
})
export class PushModule {}
