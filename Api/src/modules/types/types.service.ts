import { HttpStatus, Injectable } from '@nestjs/common';
import { ErrorCode, PublicErrorMessages } from '../../common/constants/error-codes';
import { buildPaginationMeta } from '../../common/dto/pagination-query.dto';
import { AppException } from '../../common/exceptions/app.exception';
import { PrismaService } from '../../database/prisma.service';
import {
  CreateMusicTypeDto,
  ListTypesQueryDto,
  UpdateMusicTypeDto,
} from './dto/types.dto';

@Injectable()
export class TypesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(choirId: string, query: ListTypesQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where = {
      choirId,
      ...(query.themeId ? { themeId: query.themeId } : {}),
      ...(query.search
        ? {
            name: { contains: query.search.trim(), mode: 'insensitive' as const },
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.musicType.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: 'asc' },
        include: {
          theme: { select: { id: true, name: true } },
          _count: { select: { repertoires: true } },
        },
      }),
      this.prisma.musicType.count({ where }),
    ]);

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }

  async create(choirId: string, userId: string, dto: CreateMusicTypeDto) {
    const theme = await this.prisma.theme.findFirst({
      where: { id: dto.themeId, choirId },
      select: { id: true },
    });

    if (!theme) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    return this.prisma.musicType.create({
      data: {
        choirId,
        themeId: theme.id,
        name: dto.name.trim(),
        description: dto.description?.trim() ?? null,
        createdById: userId,
      },
      include: {
        theme: { select: { id: true, name: true } },
      },
    });
  }

  async update(choirId: string, typeId: string, dto: UpdateMusicTypeDto) {
    const existing = await this.prisma.musicType.findFirst({
      where: { id: typeId, choirId },
    });

    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    if (dto.themeId) {
      const theme = await this.prisma.theme.findFirst({
        where: { id: dto.themeId, choirId },
        select: { id: true },
      });
      if (!theme) {
        throw new AppException(
          PublicErrorMessages.NOT_FOUND,
          HttpStatus.NOT_FOUND,
          ErrorCode.RESOURCE_NOT_FOUND,
        );
      }
    }

    return this.prisma.musicType.update({
      where: { id: existing.id },
      data: {
        ...(dto.themeId !== undefined ? { themeId: dto.themeId } : {}),
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() }
          : {}),
      },
      include: {
        theme: { select: { id: true, name: true } },
      },
    });
  }

  async remove(choirId: string, typeId: string): Promise<{ deleted: boolean }> {
    const existing = await this.prisma.musicType.findFirst({
      where: { id: typeId, choirId },
      include: { _count: { select: { repertoires: true } } },
    });

    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    if (existing._count.repertoires > 0) {
      throw new AppException(
        PublicErrorMessages.CONFLICT,
        HttpStatus.CONFLICT,
        ErrorCode.BUSINESS_RULE_VIOLATION,
      );
    }

    await this.prisma.musicType.delete({ where: { id: existing.id } });
    return { deleted: true };
  }
}
