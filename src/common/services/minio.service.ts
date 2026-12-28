// import { BadRequestException, Injectable, InternalServerErrorException } from '@nestjs/common';
// import { ConfigService } from '@nestjs/config';
// import { Client } from 'minio';
// import * as path from 'path';

// @Injectable()
// export class MinioService {
//   private client: Client;

//   constructor(
//     private readonly config: ConfigService,
//   ) {
//     this.client = new Client({
//       endPoint:
//         this.config.get<string>(
//           'MINIO_ENDPOINT',
//         )!,
//       port: Number(
//         this.config.get(
//           'MINIO_PORT',
//         ),
//       ),
//       useSSL:
//         this.config.get(
//           'MINIO_USE_SSL',
//         ) === 'true',
//       accessKey:
//         this.config.get<string>(
//           'MINIO_ACCESS_KEY',
//         )!,
//       secretKey:
//         this.config.get<string>(
//           'MINIO_SECRET_KEY',
//         )!,
//     });
//   }

//   async upload(
//     folder: string,
//     file: Express.Multer.File,
//     ) {
//     const bucket =
//         this.config.get<string>(
//         'MINIO_BUCKET',
//         )!;

//     const ext = path.extname(
//         file.originalname,
//     );

//     const filename =
//         `${Date.now()}${ext}`;

//     const objectName =
//         `${folder}/${filename}`;

//     await this.client.putObject(
//         bucket,
//         objectName,
//         file.buffer,
//         file.size,
//     );

//     // return {
//     //     filename,
//     //     objectName,
//     //     url: `http://${this.config.get(
//     //     'MINIO_ENDPOINT',
//     //     )}:${this.config.get(
//     //     'MINIO_PORT',
//     //     )}/${bucket}/${objectName}`,
//     // };
//     return {
//         filename,
//         objectName,
//         path: `/${objectName}`,
//         };
//     }

//     // async delete(objectName: string) {
//     //     const bucket =
//     //         this.config.get<string>(
//     //         'MINIO_BUCKET',
//     //         )!;
//     //     console.log(bucket);
//     //     console.log(objectName);
        

//     //     await this.client.removeObject(
//     //         bucket,
//     //         objectName,
//     //     );
//     // }
//   //   async delete(objectName: string) {
//   //     const bucket = this.config.get<string>('MINIO_BUCKET')!;

//   //     console.log('Bucket:', bucket);
//   //     console.log('Object:', objectName);

//   //     try {
//   //         await this.client.statObject(bucket, objectName);
//   //         console.log('Object ditemukan');

//   //         await this.client.removeObject(bucket, objectName);

//   //         console.log('Delete berhasil');
//   //     } catch (error) {
//   //         console.error(error);
//   //         throw error;
//   //     }
//   // }
//   async delete(objectName: string) {
//     const bucket = this.config.get<string>('MINIO_BUCKET')!;

//     try {
//         await this.client.removeObject(
//             bucket,
//             objectName,
//         );
//     } catch (error: any) {
//         if (error.code !== 'NotFound') {
//             throw new InternalServerErrorException(
//                 'Failed to delete file from storage',
//             );
//         }

//         // Kalau file memang tidak ada, cukup log
//         console.warn(
//             `Object ${objectName} tidak ditemukan di MinIO`,
//         );
//     }
// }
// }\



import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
} from '@aws-sdk/client-s3';

import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

import { randomUUID } from 'crypto';
import * as path from 'path';

@Injectable()
export class MinioService {
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly logger = new Logger(MinioService.name);

  constructor(
    private readonly config: ConfigService,
  ) {
    this.bucket = this.config.getOrThrow<string>('S3_BUCKET');
    
    this.client = new S3Client({
      endpoint: this.config
        .getOrThrow<string>('S3_ENDPOINT')
        .trim(),

      region: this.config.get<string>('S3_REGION', 'us-east-1'),

      // RustFS/MinIO butuh path-style; bucket Railway memakai virtual-hosted.
      forcePathStyle:
        this.config.get<string>('S3_FORCE_PATH_STYLE', 'true') !== 'false',

      credentials: {
        accessKeyId: this.config
          .getOrThrow<string>('S3_ACCESS_KEY')
          .trim(),

        secretAccessKey: this.config
          .getOrThrow<string>('S3_SECRET_KEY')
          .trim(),
      },
    });
  }

  /**
   * Check RustFS connection and bucket access
   */
  async checkConnection() {
    try {
      await this.client.send(
        new HeadBucketCommand({
          Bucket: this.bucket,
        }),
      );

      return {
        connected: true,
        bucket: this.bucket,
        message: 'RustFS connection successful',
      };
    } catch (error) {
      this.logger.error(
        'RustFS connection failed',
        error instanceof Error ? error.stack : String(error),
      );

      throw new InternalServerErrorException(
        'Unable to connect to RustFS or access the bucket',
      );
    }
  }

  /**
   * Upload file to RustFS / S3 Bucket
   */
  async upload(
    folder: string,
    file: Express.Multer.File,
  ) {
    if (!file) {
      throw new InternalServerErrorException(
        'File is required',
      );
    }

    const safeFolder = folder
      .replace(/^\/+|\/+$/g, '')
      .replace(/\.\./g, '');

    if (!safeFolder || safeFolder.includes('\\')) {
      throw new InternalServerErrorException(
        'Invalid storage folder',
      );
    }

    const ext = path.extname(file.originalname).toLowerCase();

    const filename = `${randomUUID()}${ext}`;

    const objectName = `${safeFolder}/${filename}`;

    try {
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: objectName,
          Body: file.buffer,
          ContentLength: file.size,
          ContentType: file.mimetype,
        }),
      );

      this.logger.log(`File uploaded: ${objectName}`);

      return {
        filename,
        objectName,
        path: `/${objectName}`,
        bucket: this.bucket,
        mimeType: file.mimetype,
        size: file.size,
      };
    } catch (error) {
      this.logger.error(
        'RustFS upload failed',
        error instanceof Error ? error.stack : String(error),
      );

      throw new InternalServerErrorException(
        'Failed to upload file to storage',
      );
    }
  }

  /**
   * Generate temporary download URL
   */
  async getFileUrl(
    objectName: string,
    expiresIn = 3600,
  ): Promise<string> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: objectName,
      });

      return await getSignedUrl(
        this.client,
        command,
        { expiresIn },
      );
    } catch (error) {
      this.logger.error(
        'RustFS generate URL failed',
        error instanceof Error ? error.stack : String(error),
      );

      throw new InternalServerErrorException(
        'Failed to generate file URL',
      );
    }
  }

  /**
   * Stream an object so the API can serve stored files itself.
   */
  async getObject(objectName: string) {
    const key = objectName
      .replace(/^\/+/, '')
      .replace(/\.\./g, '');

    if (!key) {
      throw new InternalServerErrorException(
        'Invalid storage object',
      );
    }

    try {
      const object = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: key,
        }),
      );

      if (!object.Body) {
        throw new InternalServerErrorException(
          'Stored file is empty',
        );
      }

      return {
        body: object.Body as NodeJS.ReadableStream,
        contentType: object.ContentType,
        contentLength: object.ContentLength,
      };
    } catch (error) {
      if (error instanceof InternalServerErrorException) {
        throw error;
      }

      this.logger.error(
        `RustFS read failed: ${key}`,
        error instanceof Error ? error.stack : String(error),
      );

      throw new InternalServerErrorException(
        'Failed to read file from storage',
      );
    }
  }

  /**
   * Delete file from RustFS / S3 Bucket
   */
  async delete(objectName: string) {
    try {
      await this.client.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: objectName,
        }),
      );

      this.logger.log(`File deleted: ${objectName}`);

      return {
        success: true,
        objectName,
      };
    } catch (error) {
      this.logger.error(
        'RustFS delete failed',
        error instanceof Error ? error.stack : String(error),
      );

      throw new InternalServerErrorException(
        'Failed to delete file from storage',
      );
    }
  }
}
