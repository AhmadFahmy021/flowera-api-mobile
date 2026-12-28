import { DataSource, DataSourceOptions } from 'typeorm';
import * as dotenv from 'dotenv';

dotenv.config();

/**
 * Supabase (PostgreSQL).
 *
 * Cara konek yang direkomendasikan: isi DATABASE_URL dari dashboard Supabase
 * (Project Settings -> Database -> Connection string -> URI).
 * Fallback: isi DB_HOST / DB_PORT / DB_USERNAME / DB_PASSWORD / DB_DATABASE.
 *
 * Catatan Supabase:
 * - Koneksi dari luar wajib TLS, jadi ssl diaktifkan otomatis bila DATABASE_URL dipakai
 *   (atau set DB_SSL=true secara eksplisit).
 * - Port 6543 = transaction pooler (untuk runtime API), port 5432 = session pooler /
 *   direct (wajib untuk migration, karena migration butuh session yang sama).
 * - Supabase membatasi jumlah koneksi, jadi pool dibuat kecil.
 */
const databaseUrl = process.env.DATABASE_URL?.trim() || undefined;
// DB_SSL eksplisit menang; otherwise TLS nyala otomatis untuk DATABASE_URL (Supabase wajib
// TLS) dan mati untuk DB_HOST lokal.
const explicitSsl = process.env.DB_SSL === 'true' ? true : process.env.DB_SSL === 'false' ? false : undefined;
const useSsl = explicitSsl ?? databaseUrl !== undefined;

const connectionOptions: Partial<DataSourceOptions> = databaseUrl
  ? {
      url: databaseUrl,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
    }
  : {
      host: process.env.DB_HOST ?? 'localhost',
      port: parseInt(process.env.DB_PORT ?? '5432', 10),
      username: process.env.DB_USERNAME ?? '',
      password: process.env.DB_PASSWORD ?? '',
      database: process.env.DB_DATABASE ?? '',
      ssl: useSsl ? { rejectUnauthorized: false } : false,
    };

export const AppDataSource = new DataSource({
  type: 'postgres',
  ...connectionOptions,

  // Schema default Supabase.
  schema: process.env.DB_SCHEMA ?? 'public',

  // Instance kecil (Supabase free/shared) -> jangan buka banyak koneksi.
  extra: {
    max: parseInt(process.env.DB_POOL_MAX ?? '10', 10),
    connectionTimeoutMillis: parseInt(process.env.DB_CONNECT_TIMEOUT ?? '10000', 10),
  },

  entities: [__dirname + '/**/*.entity{.ts,.js}'],
  migrations: [__dirname + '/migrations/*{.ts,.js}'],

  synchronize: false,
  // Log SQL memuat parameter (email, hash password), jadi hanya untuk development.
  logging: process.env.NODE_ENV === 'production' ? ['error', 'warn'] : true,
} as DataSourceOptions);
