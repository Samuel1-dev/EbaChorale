import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FileCategory, MembershipStatus, StorageDriver } from '@prisma/client';
import * as path from 'node:path';
import { ErrorCode, PublicErrorMessages } from '../../common/constants/error-codes';
import { ChoirPermission } from '../../common/constants/permissions';
import { AppException } from '../../common/exceptions/app.exception';
import { generateUuid } from '../../common/utils/crypto.util';
import { PrismaService } from '../../database/prisma.service';
import { UploadFileMetadataDto } from './dto/files.dto';
import { StorageProvider } from './interfaces/storage-provider.interface';
import {
  LocalFallbackStorageProvider,
  S3StorageProvider,
} from './providers/storage.providers';

const IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const DOCUMENT_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);
const AUDIO_MIMES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/x-m4a',
  'audio/aac',
  'audio/wav',
  'audio/x-wav',
  'audio/ogg',
]);
const VIDEO_MIMES = new Set([
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'video/x-matroska',
]);

@Injectable()
export class FilesService {
  private readonly provider: StorageProvider;
  private readonly storageDriverEnum: StorageDriver;
  private readonly signedUrlTtlSeconds: number;
  private readonly maxImageSizeBytes: number;
  private readonly maxAudioSizeBytes: number;
  private readonly maxVideoSizeBytes: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    const driver = this.configService.get<'s3' | 'local'>('storage.driver') ?? 's3';
    this.storageDriverEnum =
      driver === 'local' ? StorageDriver.LOCAL : StorageDriver.S3;
    this.provider =
      driver === 'local'
        ? new LocalFallbackStorageProvider()
        : new S3StorageProvider(configService);
    this.signedUrlTtlSeconds =
      this.configService.get<number>('storage.signedUrlTtlSeconds') ?? 900;
    this.maxImageSizeBytes =
      this.configService.get<number>('storage.maxImageSizeBytes') ??
      10 * 1024 * 1024;
    this.maxAudioSizeBytes =
      this.configService.get<number>('storage.maxAudioSizeBytes') ??
      50 * 1024 * 1024;
    this.maxVideoSizeBytes =
      this.configService.get<number>('storage.maxVideoSizeBytes') ??
      100 * 1024 * 1024;
  }

  async uploadFile(
    file: Express.Multer.File | undefined,
    dto: UploadFileMetadataDto,
    userId: string,
    isSuperAdmin: boolean,
  ) {
    if (!file || !file.buffer || file.size === 0) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.FILE_VALIDATION_ERROR,
      );
    }

    this.validateMimeAndMagicBytes(file, dto.category);

    if (dto.choirId) {
      await this.assertChoirUploadAccess(
        dto.choirId,
        userId,
        isSuperAdmin,
        dto.category,
      );
    } else if (dto.category === FileCategory.CHOIR_PHOTO) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_ERROR,
      );
    }

    const ext = this.safeExtension(file.originalname, file.mimetype);
    const folder = dto.choirId ? `choirs/${dto.choirId}` : `users/${userId}`;
    const objectKey = `${folder}/${dto.category.toLowerCase()}/${generateUuid()}${ext}`;

    await this.provider.putObject({
      objectKey,
      buffer: file.buffer,
      mimeType: file.mimetype,
    });

    const created = await this.prisma.storedFile.create({
      data: {
        objectKey,
        originalName: this.sanitizeOriginalName(file.originalname),
        mimeType: file.mimetype,
        sizeBytes: file.size,
        category: dto.category,
        storageDriver: this.storageDriverEnum,
        choirId: dto.choirId ?? null,
        uploadedById: userId,
      },
      select: {
        id: true,
        originalName: true,
        mimeType: true,
        sizeBytes: true,
        category: true,
        choirId: true,
        createdAt: true,
      },
    });

    return created;
  }

  async getSignedAccess(fileId: string, userId: string, isSuperAdmin: boolean) {
    const file = await this.assertReadAccess(fileId, userId, isSuperAdmin);
    const signedUrl = await this.provider.getSignedDownloadUrl(
      file.objectKey,
      this.signedUrlTtlSeconds,
    );

    return {
      id: file.id,
      mimeType: file.mimeType,
      sizeBytes: file.sizeBytes,
      category: file.category,
      signedUrl: signedUrl ?? `/api/v1/files/${file.id}/download`,
      expiresInSeconds: this.signedUrlTtlSeconds,
    };
  }

  async getFileContent(fileId: string, userId: string, isSuperAdmin: boolean) {
    const file = await this.assertReadAccess(fileId, userId, isSuperAdmin);
    const buffer = await this.provider.getObjectBuffer(file.objectKey);
    return {
      buffer,
      mimeType: file.mimeType,
      originalName: file.originalName,
    };
  }

  async deleteFile(
    fileId: string,
    userId: string,
    isSuperAdmin: boolean,
  ): Promise<{ deleted: boolean }> {
    const file = await this.prisma.storedFile.findUnique({
      where: { id: fileId },
    });

    if (!file) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    if (!isSuperAdmin && file.uploadedById !== userId) {
      throw new AppException(
        PublicErrorMessages.FORBIDDEN,
        HttpStatus.FORBIDDEN,
        ErrorCode.FORBIDDEN,
      );
    }

    await this.provider.deleteObject(file.objectKey);
    await this.prisma.storedFile.delete({ where: { id: file.id } });
    return { deleted: true };
  }

  private async assertChoirUploadAccess(
    choirId: string,
    userId: string,
    isSuperAdmin: boolean,
    category: FileCategory,
  ): Promise<void> {
    if (isSuperAdmin) return;

    const membership = await this.prisma.choirMembership.findUnique({
      where: { userId_choirId: { userId, choirId } },
    });

    if (!membership || membership.status !== MembershipStatus.ACTIVE) {
      throw new AppException(
        PublicErrorMessages.FORBIDDEN,
        HttpStatus.FORBIDDEN,
        ErrorCode.CHOIR_MEMBERSHIP_REQUIRED,
      );
    }

    if (category === FileCategory.CHOIR_PHOTO) {
      const perm = await this.prisma.choirRolePermission.findUnique({
        where: {
          choirId_role_permission: {
            choirId,
            role: membership.role,
            permission: ChoirPermission.CHOIR_PHOTO_UPDATE,
          },
        },
      });
      if (!perm?.isGranted && membership.role !== 'PRESIDENT') {
        throw new AppException(
          PublicErrorMessages.FORBIDDEN,
          HttpStatus.FORBIDDEN,
          ErrorCode.CHOIR_PERMISSION_DENIED,
        );
      }
    }
  }

  private async assertReadAccess(
    fileId: string,
    userId: string,
    isSuperAdmin: boolean,
  ) {
    const file = await this.prisma.storedFile.findUnique({
      where: { id: fileId },
    });

    if (!file) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    if (isSuperAdmin || file.uploadedById === userId) {
      return file;
    }

    if (file.choirId) {
      if (file.category === FileCategory.CHOIR_PHOTO) {
        return file;
      }
      const membership = await this.prisma.choirMembership.findUnique({
        where: { userId_choirId: { userId, choirId: file.choirId } },
      });
      if (!membership || membership.status !== MembershipStatus.ACTIVE) {
        throw new AppException(
          PublicErrorMessages.FORBIDDEN,
          HttpStatus.FORBIDDEN,
          ErrorCode.CHOIR_MEMBERSHIP_REQUIRED,
        );
      }
      return file;
    }

    if (file.category === FileCategory.PROFILE_PHOTO) {
      return file;
    }

    throw new AppException(
      PublicErrorMessages.FORBIDDEN,
      HttpStatus.FORBIDDEN,
      ErrorCode.FORBIDDEN,
    );
  }

  private validateMimeAndMagicBytes(
    file: Express.Multer.File,
    category: FileCategory,
  ): void {
    const isAudioCategory = category === FileCategory.SONG_AUDIO;
    const isVideoCategory = category === FileCategory.SONG_VIDEO;
    const isDocCategory =
      category === FileCategory.ANNOUNCEMENT_ATTACHMENT ||
      category === FileCategory.ABSENCE_ATTACHMENT ||
      category === FileCategory.OTHER;

    const maxBytes = isAudioCategory
      ? this.maxAudioSizeBytes
      : isVideoCategory
        ? this.maxVideoSizeBytes
        : this.maxImageSizeBytes;

    if (file.size > maxBytes) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.FILE_VALIDATION_ERROR,
      );
    }

    const allowedMimes = isAudioCategory
      ? AUDIO_MIMES
      : isVideoCategory
        ? VIDEO_MIMES
        : isDocCategory
          ? DOCUMENT_MIMES
          : IMAGE_MIMES;

    if (!allowedMimes.has(file.mimetype)) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.FILE_VALIDATION_ERROR,
      );
    }

    if (!this.hasValidMagicBytes(file.buffer, file.mimetype)) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.FILE_VALIDATION_ERROR,
      );
    }
  }

  private hasValidMagicBytes(buf: Buffer, mimeType: string): boolean {
    if (buf.length < 4) return false;
    if (mimeType === 'image/jpeg') {
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    }
    if (mimeType === 'image/png') {
      return (
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47
      );
    }
    if (mimeType === 'image/webp') {
      return (
        buf.length >= 12 &&
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    }
    if (mimeType === 'application/pdf') {
      return buf.subarray(0, 4).toString('ascii') === '%PDF';
    }
    if (mimeType === 'audio/mpeg' || mimeType === 'audio/mp3') {
      return (
        buf.subarray(0, 3).toString('ascii') === 'ID3' ||
        (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)
      );
    }
    if (mimeType === 'audio/wav' || mimeType === 'audio/x-wav') {
      return (
        buf.length >= 12 &&
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WAVE'
      );
    }
    if (mimeType === 'audio/ogg') {
      return buf.subarray(0, 4).toString('ascii') === 'OggS';
    }
    if (
      mimeType === 'audio/mp4' ||
      mimeType === 'audio/x-m4a' ||
      mimeType === 'audio/aac'
    ) {
      return (
        (buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp') ||
        (buf[0] === 0xff && (buf[1] & 0xf0) === 0xf0)
      );
    }
    if (mimeType === 'video/mp4' || mimeType === 'video/quicktime') {
      return (
        buf.length >= 8 &&
        ['ftyp', 'moov', 'mdat', 'wide', 'free'].includes(
          buf.subarray(4, 8).toString('ascii'),
        )
      );
    }
    if (mimeType === 'video/webm' || mimeType === 'video/x-matroska') {
      return (
        buf[0] === 0x1a &&
        buf[1] === 0x45 &&
        buf[2] === 0xdf &&
        buf[3] === 0xa3
      );
    }
    return false;
  }

  private safeExtension(originalname: string, mimeType: string): string {
    const map: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
      'application/pdf': '.pdf',
      'audio/mpeg': '.mp3',
      'audio/mp3': '.mp3',
      'audio/mp4': '.m4a',
      'audio/x-m4a': '.m4a',
      'audio/aac': '.aac',
      'audio/wav': '.wav',
      'audio/x-wav': '.wav',
      'audio/ogg': '.ogg',
      'video/mp4': '.mp4',
      'video/quicktime': '.mov',
      'video/webm': '.webm',
      'video/x-matroska': '.mkv',
    };
    return map[mimeType] ?? path.extname(originalname).slice(0, 10);
  }

  private sanitizeOriginalName(name: string): string {
    return path.basename(name).replace(/[^a-zA-Z0-9._\-\s]/g, '_').slice(0, 150);
  }
}
