import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { Readable } from 'node:stream';
import { ErrorCode, PublicErrorMessages } from '../../../common/constants/error-codes';
import { AppException } from '../../../common/exceptions/app.exception';
import {
  StorageProvider,
  StoredObjectPayload,
} from '../interfaces/storage-provider.interface';

export class S3StorageProvider implements StorageProvider {
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(configService: ConfigService) {
    const endpoint = configService.get<string>('storage.s3Endpoint');
    const region = configService.get<string>('storage.s3Region') ?? 'eu-west-3';
    this.bucket =
      configService.get<string>('storage.s3Bucket') ?? 'eba-chorale-media';

    this.client = new S3Client({
      region,
      ...(endpoint ? { endpoint } : {}),
      forcePathStyle:
        configService.get<boolean>('storage.s3ForcePathStyle') ?? false,
      credentials: {
        accessKeyId:
          configService.get<string>('storage.s3AccessKeyId') ?? '',
        secretAccessKey:
          configService.get<string>('storage.s3SecretAccessKey') ?? '',
      },
    });
  }

  async putObject(payload: StoredObjectPayload): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: payload.objectKey,
        Body: payload.buffer,
        ContentType: payload.mimeType,
      }),
    );
  }

  async getSignedDownloadUrl(
    objectKey: string,
    ttlSeconds: number,
  ): Promise<string | null> {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: objectKey,
    });
    return getSignedUrl(this.client, command, { expiresIn: ttlSeconds });
  }

  async getObjectBuffer(objectKey: string): Promise<Buffer> {
    const res = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
      }),
    );
    if (!res.Body) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }
    const stream = res.Body as Readable;
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }

  async deleteObject(objectKey: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
      }),
    );
  }
}

export class LocalFallbackStorageProvider implements StorageProvider {
  private readonly baseDir = path.resolve(process.cwd(), 'storage-tmp');

  async putObject(payload: StoredObjectPayload): Promise<void> {
    const targetPath = this.resolveSafePath(payload.objectKey);
    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, payload.buffer);
  }

  async getSignedDownloadUrl(): Promise<string | null> {
    // Le driver local passe par le flux proxy authentifié /files/:id/download
    return null;
  }

  async getObjectBuffer(objectKey: string): Promise<Buffer> {
    const targetPath = this.resolveSafePath(objectKey);
    try {
      return await fs.readFile(targetPath);
    } catch {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }
  }

  async deleteObject(objectKey: string): Promise<void> {
    const targetPath = this.resolveSafePath(objectKey);
    await fs.unlink(targetPath).catch(() => undefined);
  }

  private resolveSafePath(objectKey: string): string {
    const safeKey = objectKey.replace(/[^a-zA-Z0-9/_\-.]/g, '_');
    const resolved = path.resolve(this.baseDir, safeKey);
    if (!resolved.startsWith(this.baseDir + path.sep)) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.FILE_VALIDATION_ERROR,
      );
    }
    return resolved;
  }
}
