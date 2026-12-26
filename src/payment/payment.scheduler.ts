import { Injectable, Logger } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import { PaymentService } from "./payment.service";

@Injectable()
export class PaymentScheduler {

    private readonly logger =
        new Logger(PaymentScheduler.name);

    constructor(

        private readonly paymentService: PaymentService,

    ) {}

    @Cron("*/5 * * * *")
    async syncPendingPayments() {

        this.logger.log(
            "Sync Pending Payment..."
        );

        try {

            await this.paymentService.syncPendingPayments();

        } catch (error) {

            // Misalnya DNS/koneksi database putus sebentar; dicoba lagi di jadwal berikutnya.
            this.logger.warn(
                `Sync pending payment gagal, dicoba lagi di jadwal berikutnya: ${error instanceof Error ? error.message : String(error)}`
            );

        }

    }

}