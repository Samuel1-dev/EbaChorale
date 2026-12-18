import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ErrorCode, PublicErrorMessages } from '../../common/constants/error-codes';
import { AppException } from '../../common/exceptions/app.exception';
import { PrismaService } from '../../database/prisma.service';
import {
  CreateSongTemplateDto,
  UpdateSongTemplateDto,
} from './dto/song-templates.dto';

@Injectable()
export class SongTemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(choirId: string) {
    return this.prisma.songTemplate.findMany({
      where: {
        OR: [{ isSystem: true, choirId: null }, { choirId }],
      },
      orderBy: [{ isSystem: 'desc' }, { isDefault: 'desc' }, { name: 'asc' }],
    });
  }

  async create(choirId: string, userId: string, dto: CreateSongTemplateDto) {
    return this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.songTemplate.updateMany({
          where: { choirId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.songTemplate.create({
        data: {
          choirId,
          name: dto.name.trim(),
          description: dto.description?.trim() ?? null,
          isSystem: false,
          isDefault: dto.isDefault ?? false,
          fieldsSchema: dto.fieldsSchema as unknown as Prisma.InputJsonValue,
          createdById: userId,
        },
      });
    });
  }

  async update(
    choirId: string,
    templateId: string,
    dto: UpdateSongTemplateDto,
  ) {
    const existing = await this.prisma.songTemplate.findFirst({
      where: { id: templateId, choirId, isSystem: false },
    });

    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.songTemplate.updateMany({
          where: { choirId, isDefault: true, id: { not: existing.id } },
          data: { isDefault: false },
        });
      }

      return tx.songTemplate.update({
        where: { id: existing.id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description.trim() }
            : {}),
          ...(dto.isDefault !== undefined ? { isDefault: dto.isDefault } : {}),
          ...(dto.fieldsSchema !== undefined
            ? {
                fieldsSchema:
                  dto.fieldsSchema as unknown as Prisma.InputJsonValue,
              }
            : {}),
        },
      });
    });
  }

  async remove(
    choirId: string,
    templateId: string,
  ): Promise<{ deleted: boolean }> {
    const existing = await this.prisma.songTemplate.findFirst({
      where: { id: templateId, choirId, isSystem: false },
    });

    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    await this.prisma.songTemplate.delete({ where: { id: existing.id } });
    return { deleted: true };
  }
}
