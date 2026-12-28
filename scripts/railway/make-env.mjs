/**
 * Susun `.env.railway` dari `.env` dan folder `keys/`, siap ditempel ke
 * Railway → service API → Variables → RAW Editor.
 *
 * File ini berisi rahasia: sudah masuk .gitignore, jangan dibagikan.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const env = dotenv.parse(fs.readFileSync(path.join(ROOT, '.env')));

const pem = (name) =>
  fs.readFileSync(path.join(ROOT, env[name]), 'utf8').trim().replace(/\r?\n/g, '\\n');

const COPIED = [
  'DATABASE_URL',
  'JWT_ACCESS_EXPIRES',
  'JWT_REFRESH_EXPIRES',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'GOOGLE_REDIRECT_URL',
  'MIDTRANS_IS_PRODUCTION',
  'MIDTRANS_SERVER_KEY',
  'MIDTRANS_CLIENT_KEY',
  'MIDTRANS_BASE_URL',
  'EXPO_ACCESS_TOKEN',
];

const values = {
  NODE_ENV: 'production',
  // Sama dengan target port di Settings → Networking.
  PORT: '8080',
  DB_POOL_MAX: '5',
  ...Object.fromEntries(COPIED.filter((key) => env[key]).map((key) => [key, env[key]])),
  ...Object.fromEntries(
    ['ACCESS', 'REFRESH'].flatMap((type) =>
      ['PRIVATE', 'PUBLIC'].map((kind) => {
        const name = `JWT_${type}_${kind}_KEY`;
        return [name, pem(name)];
      }),
    ),
  ),
  GOOGLE_CALLBACK_URL: 'https://${{RAILWAY_PUBLIC_DOMAIN}}/api/auth/google/callback',
  // Diisi Railway dari bucket bernama "foto".
  S3_ENDPOINT: '${{foto.ENDPOINT}}',
  S3_REGION: '${{foto.REGION}}',
  S3_BUCKET: '${{foto.BUCKET}}',
  S3_ACCESS_KEY: '${{foto.ACCESS_KEY_ID}}',
  S3_SECRET_KEY: '${{foto.SECRET_ACCESS_KEY}}',
  S3_FORCE_PATH_STYLE: 'false',
};

const text = Object.entries(values)
  .map(([key, value]) => `${key}="${value}"`)
  .join('\n');
fs.writeFileSync(path.join(ROOT, '.env.railway'), `${text}\n`);
console.log(`.env.railway dibuat, ${Object.keys(values).length} variabel. Jangan dibagikan.`);
