import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * BIRTH_PLACE / BIRTH_DATE / GENDER / NO_HP dibuat opsional.
 *
 * Profil dibuat saat user pertama kali mengisi data diri atau alamat, dan
 * form mengizinkan simpan sebagian (mis. hanya nomor HP). DDL lama mewajibkan
 * keempat kolom terisi, sehingga insert parsial gagal dengan
 * "null value in column BIRTH_PLACE violates not-null constraint".
 */
export class ProfileOptionalFields1796839680355 implements MigrationInterface {
  name = 'ProfileOptionalFields1796839680355';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "PROFILE"
        ALTER COLUMN "BIRTH_PLACE" DROP NOT NULL,
        ALTER COLUMN "BIRTH_DATE" DROP NOT NULL,
        ALTER COLUMN "GENDER" DROP NOT NULL,
        ALTER COLUMN "NO_HP" DROP NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Kolom wajib butuh nilai untuk semua baris lama sebelum NOT NULL dipasang lagi.
    await queryRunner.query(
      `UPDATE "PROFILE" SET "BIRTH_PLACE" = '-' WHERE "BIRTH_PLACE" IS NULL`,
    );
    await queryRunner.query(
      `UPDATE "PROFILE" SET "BIRTH_DATE" = now() WHERE "BIRTH_DATE" IS NULL`,
    );
    await queryRunner.query(
      `UPDATE "PROFILE" SET "GENDER" = '-' WHERE "GENDER" IS NULL`,
    );
    await queryRunner.query(
      `UPDATE "PROFILE" SET "NO_HP" = '-' WHERE "NO_HP" IS NULL`,
    );

    await queryRunner.query(
      `ALTER TABLE "PROFILE"
        ALTER COLUMN "BIRTH_PLACE" SET NOT NULL,
        ALTER COLUMN "BIRTH_DATE" SET NOT NULL,
        ALTER COLUMN "GENDER" SET NOT NULL,
        ALTER COLUMN "NO_HP" SET NOT NULL`,
    );
  }
}
