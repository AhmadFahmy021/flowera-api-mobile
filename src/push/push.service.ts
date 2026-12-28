import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';

import { PushToken } from 'src/database/entities/push-token.entity';
import { User } from 'src/database/entities/user.entity';

import { type ExpoRequestError, groupTokensByProject } from './expo-project-groups';
import { RegisterPushTokenDto } from './push.dto';

/** Expo Push API: https://docs.expo.dev/push-notifications/sending-notifications/ */
const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
/** Expo menerima maksimal 100 pesan per request. */
const EXPO_CHUNK_SIZE = 100;
const EXPO_TIMEOUT_MS = 10_000;
const EXPO_TOKEN_PATTERN = /^Expo(?:nent)?PushToken\[[^\]]+\]$/;

/**
 * Channel Android yang dibuat aplikasi (`src/lib/push-notifications.ts`).
 * Android tidak menampilkan notifikasi yang channel-nya belum ada di
 * perangkat, jadi nilainya harus sama persis.
 */
export const ORDER_CHANNEL_ID = 'orders';

export interface PushMessage {
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

export interface PushTicket {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: { error?: string; [key: string]: unknown };
}

export interface PushSendResult {
  sent: number;
  failed: number;
  tickets: { token: string; ticket: PushTicket }[];
}

@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);

  constructor(
    private readonly config: ConfigService,
    @InjectRepository(PushToken)
    private readonly tokenRepository: Repository<PushToken>,
  ) {}

  isExpoPushToken(token: unknown): token is string {
    return typeof token === 'string' && EXPO_TOKEN_PATTERN.test(token);
  }

  // ─────────────────────────────────────
  // Token milik user yang login
  // ─────────────────────────────────────

  async listForUser(userId: number) {
    const tokens = await this.tokenRepository.find({
      where: { user: { id: userId } },
      order: { updatedAt: 'DESC' },
    });
    return {
      status: 'success',
      data: tokens.map((row) => ({
        id: row.id,
        token: row.token,
        platform: row.platform ?? null,
        device_name: row.device_name ?? null,
        updated_at: row.updatedAt,
      })),
    };
  }

  /**
   * Simpan / perbarui token. Token unik secara global: login akun lain di HP
   * yang sama memindahkan token ke akun tersebut, jadi notifikasi tidak
   * nyasar ke akun sebelumnya.
   */
  async register(userId: number, dto: RegisterPushTokenDto) {
    const token = typeof dto?.token === 'string' ? dto.token.trim() : '';
    if (!this.isExpoPushToken(token)) {
      throw new BadRequestException(
        'Token push tidak valid (format harus ExponentPushToken[...]).',
      );
    }

    const platform =
      dto.platform === 'android' || dto.platform === 'ios'
        ? dto.platform
        : null;
    const deviceName =
      typeof dto.device_name === 'string' && dto.device_name.trim()
        ? dto.device_name.trim().slice(0, 150)
        : null;

    await this.tokenRepository.upsert(
      {
        token,
        platform,
        device_name: deviceName,
        user: { id: userId } as User,
        updatedAt: new Date(),
      },
      { conflictPaths: ['token'], skipUpdateIfNoValuesChanged: false },
    );

    return { status: 'success', message: 'Token push tersimpan.' };
  }

  /** Lepas token saat logout; hanya token milik user ini yang bisa dihapus. */
  async remove(userId: number, token: unknown) {
    if (typeof token !== 'string' || !token.trim()) {
      throw new BadRequestException('Token wajib diisi.');
    }

    await this.tokenRepository
      .createQueryBuilder()
      .delete()
      .from(PushToken)
      .where('"TOKEN" = :token AND "USER_ID" = :userId', {
        token: token.trim(),
        userId,
      })
      .execute();

    return { status: 'success', message: 'Token push dihapus.' };
  }

  /** Kirim notifikasi uji ke semua perangkat milik user yang login. */
  async sendTest(userId: number) {
    const result = await this.sendToUsers([userId], {
      title: 'Tes notifikasi Flowera',
      body: 'Push notification berhasil sampai ke perangkat ini.',
      data: { type: 'test', url: '/notifications' },
    });

    if (result.tickets.length === 0) {
      throw new BadRequestException(
        'Belum ada token push terdaftar untuk akun ini. Buka aplikasi di development build lalu izinkan notifikasi.',
      );
    }

    return {
      status: 'success',
      message: `Terkirim ke ${result.sent} dari ${result.tickets.length} perangkat.`,
      data: result,
    };
  }

  // ─────────────────────────────────────
  // Pengiriman ke Expo Push API
  // ─────────────────────────────────────

  async sendToUsers(
    userIds: number[],
    message: PushMessage,
  ): Promise<PushSendResult> {
    const ids = [...new Set(userIds)].filter((id) => Number.isInteger(id));
    if (ids.length === 0) return { sent: 0, failed: 0, tickets: [] };

    const rows = await this.tokenRepository.find({
      where: { user: { id: In(ids) } },
    });
    return this.sendToTokens(
      rows.map((row) => row.token),
      message,
    );
  }

  async sendToTokens(
    tokens: string[],
    message: PushMessage,
  ): Promise<PushSendResult> {
    const valid = [...new Set(tokens)].filter((token) =>
      this.isExpoPushToken(token),
    );
    const results: PushSendResult['tickets'] = [];

    for (let start = 0; start < valid.length; start += EXPO_CHUNK_SIZE) {
      const chunk = valid.slice(start, start + EXPO_CHUNK_SIZE);
      const tickets = await this.postChunk(chunk, message);
      chunk.forEach((token, index) => {
        results.push({
          token,
          ticket: tickets[index] ?? {
            status: 'error',
            message: 'Expo tidak mengembalikan ticket.',
          },
        });
      });
    }

    await this.pruneUnregistered(results);

    const sent = results.filter((r) => r.ticket.status === 'ok').length;
    return { sent, failed: results.length - sent, tickets: results };
  }

  private async postChunk(
    chunk: string[],
    message: PushMessage,
  ): Promise<PushTicket[]> {
    const payload = chunk.map((to) => ({
      to,
      title: message.title,
      body: message.body,
      data: message.data ?? {},
      sound: 'default',
      priority: 'high',
      channelId: ORDER_CHANNEL_ID,
    }));

    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    };
    // Wajib hanya bila "Enhanced Security for Push Notifications" diaktifkan
    // di pengaturan project expo.dev.
    const accessToken = this.config.get<string>('EXPO_ACCESS_TOKEN')?.trim();
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

    try {
      const response = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(EXPO_TIMEOUT_MS),
      });
      const json = (await response.json().catch(() => null)) as {
        data?: unknown;
        errors?: ExpoRequestError[];
      } | null;

      const groups = groupTokensByProject(json?.errors?.[0], chunk);
      if (groups) return this.postGroups(groups, chunk, message);

      if (!response.ok || !Array.isArray(json?.data)) {
        const reason =
          json?.errors?.[0]?.message ?? `HTTP ${response.status} dari Expo`;
        this.logger.warn(`Expo push ditolak: ${reason}`);
        return chunk.map(() => ({ status: 'error', message: reason }));
      }

      return json.data as PushTicket[];
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Gagal menghubungi Expo push: ${reason}`);
      return chunk.map(() => ({ status: 'error', message: reason }));
    }
  }

  /** Kirim ulang per project Expo; urutan ticket tetap mengikuti `chunk`. */
  private async postGroups(
    groups: string[][],
    chunk: string[],
    message: PushMessage,
  ): Promise<PushTicket[]> {
    const ticketByToken = new Map<string, PushTicket>();
    for (const group of groups) {
      const tickets = await this.postChunk(group, message);
      group.forEach((token, index) => ticketByToken.set(token, tickets[index]));
    }
    return chunk.map(
      (token) =>
        ticketByToken.get(token) ?? {
          status: 'error',
          message: 'Expo tidak mengembalikan ticket.',
        },
    );
  }

  /** Token yang di-uninstall/di-reset tidak akan pernah valid lagi. */
  private async pruneUnregistered(results: PushSendResult['tickets']) {
    const stale = results
      .filter((r) => r.ticket.details?.error === 'DeviceNotRegistered')
      .map((r) => r.token);
    if (stale.length === 0) return;

    try {
      await this.tokenRepository.delete({ token: In(stale) });
      this.logger.log(`Menghapus ${stale.length} token push yang tidak aktif.`);
    } catch (error) {
      this.logger.warn(`Gagal menghapus token push basi: ${String(error)}`);
    }
  }
}
