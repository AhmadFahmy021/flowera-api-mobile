import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Booking: tanggal tiba, tanggal mulai dikerjakan, dan penanda pengingat.
 * Semua kolom boleh kosong, jadi pesanan biasa dan pesanan lama tidak berubah.
 */
export class OrderBooking1798416000000 implements MigrationInterface {
  name = 'OrderBooking1798416000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "ORDER" ADD "DELIVERY_DATE" date`);
    await queryRunner.query(`ALTER TABLE "ORDER" ADD "WORK_START_DATE" date`);
    await queryRunner.query(
      `ALTER TABLE "ORDER" ADD "BOOKING_REMINDED_AT" TIMESTAMP`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ORDER" DROP COLUMN "BOOKING_REMINDED_AT"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ORDER" DROP COLUMN "WORK_START_DATE"`,
    );
    await queryRunner.query(`ALTER TABLE "ORDER" DROP COLUMN "DELIVERY_DATE"`);
  }
}
