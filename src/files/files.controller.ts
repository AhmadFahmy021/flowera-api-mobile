import {
  Controller,
  Get,
  Param,
  Res,
} from '@nestjs/common';
import express from 'express';

import { MinioService } from 'src/common/services/minio.service';

/**
 * Menyajikan objek storage (`stores/..`, `products/..`, `avatars/..`) lewat
 * backend, karena endpoint S3/RustFS biasanya tidak terjangkau dari perangkat.
 */
@Controller('files')
export class FilesController {
  constructor(private readonly minioService: MinioService) {}

  @Get('*path')
  async get(
    @Param('path') segments: string | string[],
    @Res() res: express.Response,
  ) {
    const key = (Array.isArray(segments) ? segments.join('/') : segments)
      .replace(/^\/+/, '')
      .replace(/\.\./g, '');

    const object = await this.minioService.getObject(key);

    res.setHeader(
      'Content-Type',
      object.contentType ?? 'application/octet-stream',
    );
    res.setHeader(
      'Cache-Control',
      'public, max-age=86400, immutable',
    );
    if (object.contentLength !== undefined) {
      res.setHeader('Content-Length', String(object.contentLength));
    }

    object.body.pipe(res);
  }
}
