import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Order } from 'src/database/entities/order.entity';
import { PushModule } from 'src/push/push.module';

import { BookingReminderScheduler } from './booking-reminder.scheduler';

@Module({
  imports: [TypeOrmModule.forFeature([Order]), PushModule],
  providers: [BookingReminderScheduler],
})
export class BookingModule {}
