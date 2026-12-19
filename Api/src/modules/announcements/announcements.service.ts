import { HttpStatus, Injectable } from '@nestjs/common';
import { NotificationType, Prisma } from '@prisma/client';
import { ErrorCode, PublicErrorMessages } from '../../common/constants/error-codes';
import {
  buildPaginationMeta,
  PaginationQueryDto,
} from '../../common/dto/pagination-query.dto';
import { AppException } from '../../common/exceptions/app.exception';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  CreateAnnouncementDto,
  UpdateAnnouncementDto,
} from './dto/announcements.dto';

@Injectable()
export class AnnouncementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async list(choirId: string, query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 15;
    const skip = (page - 1) * limit;

    const where: Prisma.AnnouncementWhereInput = {
      choirId,
      isArchived: false,
      ...(query.search
        ? {
            OR: [
              {
                title: { contains: query.search.trim(), mode: 'insensitive' },
              },
              {
                content: { contains: query.search.trim(), mode: 'insensitive' },
              },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.announcement.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }],
        include: {
          publishedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
      }),
      this.prisma.announcement.count({ where }),
    ]);

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }

  async getById(choirId: string, announcementId: string) {
    const item = await this.prisma.announcement.findFirst({
      where: { id: announcementId, choirId },
      include: {
        publishedBy: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });

    if (!item) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    return item;
  }

  async create(choirId: string, userId: string, dto: CreateAnnouncementDto) {
    if (dto.attachmentFileId) {
      const file = await this.prisma.storedFile.findFirst({
        where: {
          id: dto.attachmentFileId,
          OR: [{ choirId }, { choirId: null }],
        },
        select: { id: true },
      });
      if (!file) {
        throw new AppException(
          PublicErrorMessages.INVALID_REQUEST_DATA,
          HttpStatus.BAD_REQUEST,
          ErrorCode.VALIDATION_ERROR,
        );
      }
    }

    const created = await this.prisma.announcement.create({
      data: {
        choirId,
        title: dto.title.trim(),
        content: dto.content.trim(),
        priority: dto.priority,
        attachmentFileId: dto.attachmentFileId ?? null,
        isPinned: dto.isPinned ?? false,
        publishedById: userId,
      },
    });

    await this.notificationsService.dispatchToChoirMembers({
      choirId,
      type: NotificationType.ANNOUNCEMENT,
      title: created.title,
      body: created.content.slice(0, 140),
      data: { announcementId: created.id, choirId },
      excludeUserId: userId,
    });

    return created;
  }

  async update(
    choirId: string,
    announcementId: string,
    dto: UpdateAnnouncementDto,
  ) {
    const existing = await this.prisma.announcement.findFirst({
      where: { id: announcementId, choirId },
    });

    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    return this.prisma.announcement.update({
      where: { id: existing.id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.content !== undefined ? { content: dto.content.trim() } : {}),
        ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
        ...(dto.attachmentFileId !== undefined
          ? { attachmentFileId: dto.attachmentFileId }
          : {}),
        ...(dto.isPinned !== undefined ? { isPinned: dto.isPinned } : {}),
        ...(dto.isArchived !== undefined ? { isArchived: dto.isArchived } : {}),
      },
    });
  }

  async remove(
    choirId: string,
    announcementId: string,
  ): Promise<{ deleted: boolean }> {
    const existing = await this.prisma.announcement.findFirst({
      where: { id: announcementId, choirId },
      select: { id: true },
    });

    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    await this.prisma.announcement.delete({ where: { id: existing.id } });
    return { deleted: true };
  }
}
