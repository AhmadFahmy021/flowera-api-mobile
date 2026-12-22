import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Order } from 'src/database/entities/order.entity';

import { UpdateOrderStatusDto } from './order.dto';
import { withSafeUser } from 'src/common/helpers/safe-user.helper';
import { OrderNotificationService } from 'src/push/order-notification.service';
import { isOrderPushEvent } from 'src/push/order-messages';

@Injectable()
export class OrderService {
  constructor(
    private readonly orderNotifications: OrderNotificationService,
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
  ) {}

  // ─────────────────────────────────────
  // Get All Orders (admin)
  // ─────────────────────────────────────
  async findAll() {
    const orders = await this.orderRepository.find({
      relations: [
        'user_id',
        'order_item',
        'order_item.product_id',
        'order_item.product_variant_id',
        'order_item.store_id',
        'payment_order',
      ],
      order: {
        createdAt: 'DESC',
      },
    });

    return {
      status: 'success',
      data: orders.map((order) => withSafeUser(order, 'user_id')),
    };
  }

  // ─────────────────────────────────────
  // Get Order Detail (admin)
  // ─────────────────────────────────────
  async findOne(orderId: string) {
    const id = Number(orderId);
    if (isNaN(id)) throw new BadRequestException('Invalid order ID');

    const order = await this.orderRepository.findOne({
      where: { id },
      relations: [
        'user_id',
        'order_item',
        'order_item.product_id',
        'order_item.product_variant_id',
        'order_item.store_id',
      ],
    });

    if (!order) throw new NotFoundException('Order not found');

    return { status: 'success', data: withSafeUser(order, 'user_id') };
  }

  // ─────────────────────────────────────
  // Update Order Status (admin)
  // ─────────────────────────────────────
  async updateStatus(orderId: string, dto: UpdateOrderStatusDto) {
    const id = Number(orderId);
    if (isNaN(id)) throw new BadRequestException('Invalid order ID');

    const order = await this.orderRepository.findOne({ where: { id } });

    if (!order) throw new NotFoundException('Order not found');

    const updateData: any = { status: dto.status };

    await this.orderRepository.update(id, updateData);

    if (
      order.status !== dto.status &&
      dto.status !== 'REVISION_REQUESTED' &&
      isOrderPushEvent(dto.status)
    ) {
      void this.orderNotifications.notify(id, dto.status);
    }

    return { status: 'success', message: `Order status updated to ${dto.status}` };
  }
}
