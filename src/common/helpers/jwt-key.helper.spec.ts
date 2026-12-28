import { ConfigService } from '@nestjs/config';
import { generateKeyPairSync } from 'crypto';
import * as jwt from 'jsonwebtoken';
import { readJwtKey } from './jwt-key.helper';

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});

const config = (values: Record<string, string>) => new ConfigService(values);

describe('readJwtKey', () => {
  it('membaca isi PEM langsung maupun dengan \\n tertulis', () => {
    const c = config({
      PRIV: privateKey.replace(/\n/g, '\\n'),
      PUB: publicKey,
    });
    const token = jwt.sign({ uid: 7 }, readJwtKey(c, 'PRIV'), {
      algorithm: 'RS256',
    });
    expect(
      jwt.verify(token, readJwtKey(c, 'PUB'), { algorithms: ['RS256'] }),
    ).toMatchObject({ uid: 7 });
  });

  it('membaca path file relatif ke root project', () => {
    expect(
      readJwtKey(config({ K: 'package.json' }), 'K').toString(),
    ).toContain('flowera-api');
  });

  it('menolak nilai kosong dan file yang tidak ada', () => {
    expect(() => readJwtKey(config({}), 'K')).toThrow('belum diisi');
    expect(() => readJwtKey(config({ K: 'keys/tidak-ada.pem' }), 'K')).toThrow(
      'tidak ditemukan',
    );
  });
});
