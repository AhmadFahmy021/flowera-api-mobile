/**
 * Buat akun admin (atau jadikan user yang sudah ada sebagai admin).
 *
 * Pemakaian:
 *   npx ts-node -r tsconfig-paths/register scripts/create-admin.ts <email> <password> [nama]
 *
 * - Email belum terdaftar → user baru dibuat (password di-hash bcrypt).
 * - Email sudah terdaftar → password TIDAK diubah, hanya ditambah baris ADMIN.
 * Role admin = punya baris di tabel ADMIN (lihat auth.service `roles`).
 */
import * as bcrypt from 'bcrypt';
import { DataSource, DataSourceOptions } from 'typeorm';
import { AppDataSource } from '../src/database/data-source';
import { Admin } from '../src/database/entities/admin.entity';
import { User } from '../src/database/entities/user.entity';

async function main(): Promise<void> {
  const [email, password, name = 'Admin Flowera'] = process.argv.slice(2);
  if (!email || !password) {
    console.error('Usage: create-admin.ts <email> <password> [nama]');
    process.exit(1);
  }
  if (password.length < 6) {
    console.error('Password minimal 6 karakter.');
    process.exit(1);
  }

  // Jangan log SQL: parameter berisi hash password.
  const dataSource = new DataSource({
    ...AppDataSource.options,
    logging: false,
  } as DataSourceOptions);
  await dataSource.initialize();

  try {
    await dataSource.transaction(async (manager) => {
      const users = manager.getRepository(User);
      const admins = manager.getRepository(Admin);

      let user = await users.findOne({ where: { email: email.toLowerCase() } });
      if (user) {
        console.log(`User ${email} sudah ada (id ${user.id}); password tidak diubah.`);
      } else {
        user = await users.save(
          users.create({
            name,
            email: email.toLowerCase(),
            password: await bcrypt.hash(password, 10),
          }),
        );
        console.log(`User ${email} dibuat (id ${user.id}).`);
      }

      const existing = await admins.findOne({ where: { user: { id: user.id } } });
      if (existing) {
        console.log('User ini sudah admin.');
        return;
      }
      await admins.save(admins.create({ level: 'SUPER_ADMIN', user }));
      console.log('Baris ADMIN ditambahkan.');
    });
  } finally {
    await dataSource.destroy();
  }
}

main().catch((err) => {
  console.error('Gagal membuat admin:', err instanceof Error ? err.message : err);
  process.exit(1);
});
