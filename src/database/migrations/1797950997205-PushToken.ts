import { MigrationInterface, QueryRunner } from 'typeorm';

/** Tabel token Expo push untuk notifikasi status pesanan. */
export class PushToken1797950997205 implements MigrationInterface {
  name = 'PushToken1797950997205';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "PUSH_TOKEN" ("ID" SERIAL NOT NULL, "TOKEN" character varying(255) NOT NULL, "PLATFORM" character varying(20), "DEVICE_NAME" character varying(150), "CREATED_AT" TIMESTAMP NOT NULL DEFAULT now(), "UPDATED_AT" TIMESTAMP NOT NULL DEFAULT now(), "USER_ID" integer NOT NULL, CONSTRAINT "UQ_PUSH_TOKEN_TOKEN" UNIQUE ("TOKEN"), CONSTRAINT "PK_PUSH_TOKEN" PRIMARY KEY ("ID"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_PUSH_TOKEN_USER_ID" ON "PUSH_TOKEN" ("USER_ID")`,
    );
    await queryRunner.query(
      `ALTER TABLE "PUSH_TOKEN" ADD CONSTRAINT "FK_PUSH_TOKEN_USER_ID" FOREIGN KEY ("USER_ID") REFERENCES "USERS"("ID") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "PUSH_TOKEN" DROP CONSTRAINT "FK_PUSH_TOKEN_USER_ID"`,
    );
    await queryRunner.query(`DROP INDEX "IDX_PUSH_TOKEN_USER_ID"`);
    await queryRunner.query(`DROP TABLE "PUSH_TOKEN"`);
  }
}
