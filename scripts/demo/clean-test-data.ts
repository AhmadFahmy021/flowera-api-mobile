/**
 * Hapus permanen akun test beserta semua data turunannya dan file gambarnya.
 *
 *   npx ts-node -r tsconfig-paths/register -O '{"module":"commonjs"}' \
 *     scripts/demo/clean-test-data.ts --user-ids 1,2,6 [--confirm]
 *
 * Tanpa --confirm hanya menampilkan apa yang akan dihapus (transaksi di-rollback).
 * Akun admin, kategori, dan tabel migrations tidak pernah disentuh.
 * Selalu backup database dulu sebelum memakai --confirm.
 */
import { connect, purgeUsers, removeFiles } from './lib';

function parseArgs() {
  const args = process.argv.slice(2);
  const i = args.indexOf('--user-ids');
  const list = i >= 0 ? args[i + 1] ?? '' : '';
  const userIds = list
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);
  return { userIds, confirm: args.includes('--confirm') };
}

class Rollback extends Error {}

async function main() {
  const { userIds, confirm } = parseArgs();
  if (userIds.length === 0) {
    console.error('Pakai: clean-test-data.ts --user-ids 1,2,3 [--confirm]');
    process.exit(1);
  }

  const ds = await connect();
  let result: Awaited<ReturnType<typeof purgeUsers>> | null = null;
  try {
    const found: { ID: number; NAME: string }[] = await ds.query(
      `SELECT "ID", "NAME" FROM "USERS" WHERE "ID" = ANY($1) ORDER BY "ID"`,
      [userIds],
    );
    console.log(`User ditemukan: ${found.map((u) => `${u.ID} (${u.NAME})`).join(', ') || '-'}`);

    await ds
      .transaction(async (m) => {
        result = await purgeUsers(m, userIds);
        if (!confirm) throw new Rollback();
      })
      .catch((e) => {
        if (!(e instanceof Rollback)) throw e;
      });
  } finally {
    await ds.destroy();
  }

  const r = result as Awaited<ReturnType<typeof purgeUsers>> | null;
  if (!r) return;
  console.log(confirm ? '\nTerhapus:' : '\nAKAN dihapus (dry run, belum ada perubahan):');
  console.table(r.counts);
  console.log(`File storage: ${r.fileKeys.length}`);
  r.fileKeys.forEach((k) => console.log(`  ${k}`));

  if (!confirm) {
    console.log('\nJalankan ulang dengan --confirm untuk benar-benar menghapus.');
    return;
  }
  const files = await removeFiles(r.fileKeys);
  console.log(`File terhapus dari storage: ${files.ok}/${r.fileKeys.length}`);
  files.failed.forEach((f) => console.log(`  GAGAL ${f}`));
}

main().catch((e) => {
  console.error('Gagal:', e instanceof Error ? e.message : e);
  process.exit(1);
});
