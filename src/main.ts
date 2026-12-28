import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import cookieParser from 'cookie-parser';
import { isIP } from 'net';
import { join } from 'path';
import { NestExpressApplication } from '@nestjs/platform-express';

/**
 * Origin yang boleh memanggil API dari browser.
 *
 * Aplikasi mobile (React Native) tidak mengirim header Origin, jadi tidak
 * pernah terkena CORS. Yang butuh izin adalah Expo web: origin-nya ikut IP LAN
 * mesin yang menjalankan Metro, sehingga origin loopback dan alamat privat
 * diterima apa pun IP-nya. Domain produksi tetap harus didaftarkan eksplisit
 * lewat CORS_ORIGINS.
 */
const explicitOrigins = new Set(
  (
    process.env.CORS_ORIGINS ??
    [
      'https://flowera.my.id',
      'https://gitkarya.rajatransform.com',
      'http://localhost:3001',
      'http://localhost:8081',
      'http://localhost:19006',
    ].join(',')
  )
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean),
);

const PRIVATE_IPV4 =
  /^(?:10\.|127\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.)/;

function isAllowedOrigin(origin: string): boolean {
  if (explicitOrigins.has(origin)) return true;

  try {
    const { hostname } = new URL(origin);
    return (
      // Pameran GitKarya bisa menyajikan tiap karya di subdomainnya sendiri.
      hostname.endsWith('.gitkarya.rajatransform.com') ||
      hostname === 'localhost' ||
      (isIP(hostname) === 4 && PRIVATE_IPV4.test(hostname))
    );
  } catch {
    return false;
  }
}

async function bootstrap() {
  // const app = await NestFactory.create(AppModule);
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.useStaticAssets(join(process.cwd(), 'src', 'uploads'), {
    prefix: '/uploads/',
  });
  app.use(cookieParser());
  app.enableCors({
    // Tanpa Origin: permintaan non-browser (curl, React Native) selalu lolos.
    // Origin yang ditolak cukup diberi `false` — browser memblokirnya sendiri
    // karena header Access-Control-Allow-Origin tidak dikirim, jadi tidak perlu
    // melempar error (yang hanya menghasilkan 500 di log).
    origin: (origin, callback) =>
      callback(null, !origin || isAllowedOrigin(origin)),
    credentials: true,
  });

  app.setGlobalPrefix('api');
  await app.listen(process.env.PORT ?? 3001);
}
bootstrap();
