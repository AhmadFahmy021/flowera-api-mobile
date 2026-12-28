import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import {
  In,
  IsNull,
  LessThanOrEqual,
  MoreThanOrEqual,
  Repository,
} from 'typeorm';

import { toJakartaDate } from 'src/common/helpers/booking.helper';
import { Order } from 'src/database/entities/order.entity';
import { OrderNotificationService } from 'src/push/order-notification.service';

/** Sudah dibayar, tetapi belum dikerjakan penjual. */
const WAITING_STATUSES = ['PAID', 'CONFIRM_SELLER'];

/**
 * Mengingatkan penjual dan pembeli saat booking waktunya dikerjakan.
 *
 * Dicek tiap jam (08.00–20.00 WIB), bukan sekali sehari, supaya pengingat
 * tetap terkirim kalau server sempat mati di pagi hari.
 */
@Injectable()
export class BookingReminderScheduler {
  private readonly logger = new Logger(BookingReminderScheduler.name);

  constructor(
    private readonly orderNotifications: OrderNotificationService,
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
  ) {}

  @Cron('0 8-20 * * *', { timeZone: 'Asia/Jakarta' })
  async handleCron(): Promise<void> {
    try {
      await this.sendDueReminders();
    } catch (error) {
      this.logger.warn(
        `Pengingat booking gagal, dicoba lagi di jadwal berikutnya: ${String(error)}`,
      );
    }
  }

  async sendDueReminders(now = new Date()): Promise<number> {
    const today = toJakartaDate(now);
    const due = await this.orderRepository.find({
      where: {
        status: In(WAITING_STATUSES),
        workStartDate: LessThanOrEqual(today),
        deliveryDate: MoreThanOrEqual(today),
        bookingRemindedAt: IsNull(),
      },
    });

    let sent = 0;
    for (const order of due) {
      // Booking yang baru dibuat hari ini sudah punya notifikasi pembayaran.
      if (toJakartaDate(order.createdAt) >= today) continue;

      // Tandai dulu: hanya proses yang berhasil mengubah baris yang mengirim,
      // jadi pengingat tidak dobel walau ada dua server berjalan.
      const claim = await this.orderRepository.update(
        { id: order.id, bookingRemindedAt: IsNull() },
        { bookingRemindedAt: now },
      );
      if (!claim.affected) continue;

      await this.orderNotifications.notify(order.id, 'BOOKING_REMINDER');
      sent += 1;
    }
    return sent;
  }
}
