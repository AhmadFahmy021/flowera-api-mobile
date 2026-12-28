import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Order } from 'src/database/entities/order.entity';

import {
  buildOrderMessages,
  OrderPushEvent,
  orderUrlFor,
} from './order-messages';
import { PushService } from './push.service';

/**
 * Push notification perubahan status pesanan ke pembeli dan/atau penjual.
 *
 * Best-effort: `notify()` tidak pernah melempar error, jadi kegagalan Expo
 * atau token kosong tidak menggagalkan perubahan status. Panggil setelah
 * status tersimpan di database, tanpa `await` (`void ...notify(...)`) agar
 * respons API tidak menunggu Expo.
 */
@Injectable()
export class OrderNotificationService {
  private readonly logger = new Logger(OrderNotificationService.name);

  constructor(
    private readonly pushService: PushService,
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
  ) {}

  async notify(
    orderId: number,
    event: OrderPushEvent,
    extra: { note?: string | null } = {},
  ): Promise<void> {
    try {
      const order = await this.orderRepository.findOne({
        where: { id: orderId },
        relations: {
          user_id: true,
          order_item: { store_id: { seller: { user: true } } },
        },
        withDeleted: true,
      });
      if (!order) return;

      const items = order.order_item ?? [];
      const storeNames = [
        ...new Set(items.map((item) => item.store_id?.name).filter(Boolean)),
      ];
      const sellerUserIds = [
        ...new Set(
          items
            .map((item) => item.store_id?.seller?.user?.id)
            .filter((id): id is number => typeof id === 'number'),
        ),
      ];
      const buyerId = order.user_id?.id;

      const messages = buildOrderMessages(event, {
        orderNumber: order.orderNumber,
        storeName: storeNames.length === 1 ? storeNames[0] : 'Penjual',
        buyerName: order.user_id?.name ?? '',
        note: extra.note,
        deliveryDate: order.deliveryDate,
      });

      for (const message of messages) {
        const recipients =
          message.audience === 'buyer'
            ? typeof buyerId === 'number'
              ? [buyerId]
              : []
            : sellerUserIds;
        if (recipients.length === 0) continue;

        const result = await this.pushService.sendToUsers(recipients, {
          title: message.title,
          body: message.body,
          data: {
            type: 'order_status',
            event,
            status: order.status,
            orderId: order.id,
            orderNumber: order.orderNumber,
            audience: message.audience,
            url: orderUrlFor(message.audience, order.id),
          },
        });

        this.logger.log(
          `Push ${event} pesanan ${order.orderNumber} → ${message.audience}: ${result.sent}/${result.tickets.length} terkirim`,
        );
      }
    } catch (error) {
      this.logger.warn(
        `Gagal mengirim push pesanan #${orderId} (${event}): ${String(error)}`,
      );
    }
  }
}
