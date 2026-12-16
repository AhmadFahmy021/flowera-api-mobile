import { Injectable, Logger } from "@nestjs/common";
import axios from "axios";

/**
 * Pengirim notifikasi ke service terpisah (`NOTIFICATION_URL`, mis. WhatsApp
 * / email).
 *
 * Notifikasi bersifat best-effort: kalau service mati/lambat, error hanya
 * dicatat di log dan TIDAK dilempar. Sebelumnya kegagalan di sini membuat
 * aksi utama (mis. seller "Minta Konfirmasi Buyer") ikut gagal dengan 500
 * padahal datanya valid.
 */
@Injectable()
export class NotificationService {
    private readonly logger = new Logger(NotificationService.name);

    /** Jangan biarkan request user menunggu lama karena notifikasi. */
    private readonly TIMEOUT_MS = 5000;

    private async send(path: string, data: unknown): Promise<void> {
        const baseUrl = process.env.NOTIFICATION_URL?.replace(/\/+$/, "");

        if (!baseUrl) {
            this.logger.warn(`NOTIFICATION_URL kosong, notifikasi ${path} dilewati`);
            return;
        }

        try {
            await axios.post(`${baseUrl}${path}`, data, {
                timeout: this.TIMEOUT_MS,
            });
        } catch (error) {
            const reason =
                axios.isAxiosError(error)
                    ? `${error.code ?? error.response?.status ?? "error"} ${error.message}`
                    : (error as Error)?.message;
            this.logger.warn(`Gagal mengirim notifikasi ${path}: ${reason}`);
        }
    }

    async orderFinished(data: any) {
        await this.send("/notification/order-finished", data);
    }

    async orderFinishedImage(data: any) {
        await this.send("/notification/order-finished-image", data);
    }

    async orderRevisiUser(data: any) {
        await this.send("/notification/order-revision-email", data);
    }
}
