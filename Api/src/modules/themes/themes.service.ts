import { HttpStatus, Injectable } from '@nestjs/common';
import { ErrorCode, PublicErrorMessages } from '../../common/constants/error-codes';
import {
  buildPaginationMeta,
  PaginationQueryDto,
} from '../../common/dto/pagination-query.dto';
import { AppException } from '../../common/exceptions/app.exception';
import { PrismaService } from '../../database/prisma.service';
import { CreateThemeDto, UpdateThemeDto } from './dto/themes.dto';

@Injectable()
export class ThemesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(choirId: string, query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 15;
    const skip = (page - 1) * limit;

    const where = {
      choirId,
      ...(query.search
        ? {
            name: { contains: query.search.trim(), mode: 'insensitive' as const },
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.theme.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: 'asc' },
        include: {
          _count: { select: { musicTypes: true } },
        },
      }),
      this.prisma.theme.count({ where }),
    ]);

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }

  async create(choirId: string, userId: string, dto: CreateThemeDto) {
    return this.prisma.theme.create({
      data: {
        choirId,
        name: dto.name.trim(),
        description: dto.description?.trim() ?? null,
        createdById: userId,
      },
    });
  }

  async update(choirId: string, themeId: string, dto: UpdateThemeDto) {
    const existing = await this.prisma.theme.findFirst({
      where: { id: themeId, choirId },
    });
    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    return this.prisma.theme.update({
      where: { id: existing.id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() }
          : {}),
      },
    });
  }

  async remove(choirId: string, themeId: string): Promise<{ deleted: boolean }> {
    const existing = await this.prisma.theme.findFirst({
      where: { id: themeId, choirId },
      include: { _count: { select: { musicTypes: true } } },
    });

    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    if (existing._count.musicTypes > 0) {
      throw new AppException(
        PublicErrorMessages.CONFLICT,
        HttpStatus.CONFLICT,
        ErrorCode.BUSINESS_RULE_VIOLATION,
      );
    }

    await this.prisma.theme.delete({ where: { id: existing.id } });
    return { deleted: true };
  }
}
