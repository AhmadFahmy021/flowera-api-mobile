import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Baca kunci JWT dari environment.
 *
 * Nilainya boleh path file relatif ke root project (`keys/private.pem`, dipakai
 * di laptop) atau langsung isi PEM-nya, untuk hosting tanpa file rahasia
 * seperti Railway. Baris baru di dalam PEM boleh ditulis sebagai `\n`.
 */
export function readJwtKey(config: ConfigService, name: string): Buffer {
  const value = config.get<string>(name)?.trim();
  if (!value) throw new Error(`${name} belum diisi`);

  if (value.startsWith('-----BEGIN')) {
    return Buffer.from(value.replace(/\\n/g, '\n'));
  }

  const keyPath = path.join(process.cwd(), value);
  if (!fs.existsSync(keyPath)) {
    throw new Error(`${name}: file kunci tidak ditemukan: ${keyPath}`);
  }
  return fs.readFileSync(keyPath);
}
