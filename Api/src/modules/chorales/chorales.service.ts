import { HttpStatus, Injectable } from '@nestjs/common';
import { FileCategory, Prisma } from '@prisma/client';
import { ErrorCode, PublicErrorMessages } from '../../common/constants/error-codes';
import { AppException } from '../../common/exceptions/app.exception';
import { AuditLogService } from '../../common/services/audit-log.service';
import { PrismaService } from '../../database/prisma.service';
import { UpdateChoirDto, UpdateChoirPhotoDto } from './dto/chorales.dto';

@Injectable()
export class ChoralesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  async listChoirsForUser(userId: string) {
    const choirs = await this.prisma.choir.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        photoFileId: true,
        isActive: true,
        memberships: {
          where: { userId },
          select: {
            id: true,
            role: true,
            status: true,
            joinedAt: true,
            requestedAt: true,
          },
        },
      },
    });

    return choirs.map((choir) => ({
      id: choir.id,
      code: choir.code,
      name: choir.name,
      description: choir.description,
      photoFileId: choir.photoFileId,
      isActive: choir.isActive,
      myMembership: choir.memberships[0] ?? null,
    }));
  }

  async getChoirDetails(choirId: string) {
    const choir = await this.prisma.choir.findUnique({
      where: { id: choirId },
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        photoFileId: true,
        settings: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!choir) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    return choir;
  }

  async updateChoir(
    choirId: string,
    actorUserId: string,
    dto: UpdateChoirDto,
    meta: { requestId?: string; ipAddress?: string },
  ) {
    const updated = await this.prisma.choir.update({
      where: { id: choirId },
      data: {
        ...(dto.description !== undefined
          ? { description: dto.description.trim() }
          : {}),
        ...(dto.settings !== undefined
          ? { settings: dto.settings as Prisma.InputJsonValue }
          : {}),
      },
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        photoFileId: true,
        settings: true,
        updatedAt: true,
      },
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId,
      choirId,
      action: 'CHOIR_UPDATED',
      targetType: 'Choir',
      targetId: choirId,
      ipAddress: meta.ipAddress,
    });

    return updated;
  }

  async updateChoirPhoto(
    choirId: string,
    actorUserId: string,
    dto: UpdateChoirPhotoDto,
    meta: { requestId?: string; ipAddress?: string },
  ) {
    if (dto.photoFileId) {
      const file = await this.prisma.storedFile.findUnique({
        where: { id: dto.photoFileId },
        select: { id: true, category: true, choirId: true },
      });

      if (
        !file ||
        file.category !== FileCategory.CHOIR_PHOTO ||
        (file.choirId !== null && file.choirId !== choirId)
      ) {
        throw new AppException(
          PublicErrorMessages.INVALID_REQUEST_DATA,
          HttpStatus.BAD_REQUEST,
          ErrorCode.VALIDATION_ERROR,
        );
      }
    }

    const updated = await this.prisma.choir.update({
      where: { id: choirId },
      data: { photoFileId: dto.photoFileId },
      select: {
        id: true,
        code: true,
        name: true,
        photoFileId: true,
        updatedAt: true,
      },
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId,
      choirId,
      action: 'CHOIR_PHOTO_UPDATED',
      targetType: 'Choir',
      targetId: choirId,
      ipAddress: meta.ipAddress,
      metadata: { photoFileId: dto.photoFileId },
    });

    return updated;
  }
}
