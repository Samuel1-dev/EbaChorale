import { HttpStatus, Injectable } from '@nestjs/common';
import { FileCategory, Prisma } from '@prisma/client';
import { ErrorCode, PublicErrorMessages } from '../../common/constants/error-codes';
import { buildPaginationMeta } from '../../common/dto/pagination-query.dto';
import { AppException } from '../../common/exceptions/app.exception';
import { PrismaService } from '../../database/prisma.service';
import { CreateSongDto, ListSongsQueryDto, UpdateSongDto } from './dto/songs.dto';

@Injectable()
export class SongsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(choirId: string, query: ListSongsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 15;
    const skip = (page - 1) * limit;

    const where: Prisma.SongWhereInput = {
      choirId,
      ...(query.isKnown !== undefined ? { isKnown: query.isKnown } : {}),
      ...(query.search
        ? {
            OR: [
              {
                title: { contains: query.search.trim(), mode: 'insensitive' },
              },
              {
                composer: {
                  contains: query.search.trim(),
                  mode: 'insensitive',
                },
              },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.song.findMany({
        where,
        skip,
        take: limit,
        orderBy: { title: 'asc' },
        include: {
          template: { select: { id: true, name: true } },
        },
      }),
      this.prisma.song.count({ where }),
    ]);

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }

  async getById(choirId: string, songId: string) {
    const song = await this.prisma.song.findFirst({
      where: { id: songId, choirId },
      include: {
        template: true,
      },
    });

    if (!song) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    return song;
  }

  async create(choirId: string, userId: string, dto: CreateSongDto) {
    const normalizedLyrics = dto.lyrics?.trim() || null;
    if (!dto.isKnown && !normalizedLyrics) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.BUSINESS_RULE_VIOLATION,
      );
    }

    await this.validateOptionalRefs(choirId, {
      audioFileId: dto.audioFileId,
      photoFileId: dto.photoFileId,
      videoFileId: dto.videoFileId,
      templateId: dto.templateId,
    });

    return this.prisma.song.create({
      data: {
        choirId,
        templateId: dto.templateId ?? null,
        title: dto.title.trim(),
        composer: dto.composer?.trim() ?? null,
        isKnown: dto.isKnown,
        lyrics: normalizedLyrics,
        audioFileId: dto.audioFileId ?? null,
        photoFileId: dto.photoFileId ?? null,
        videoFileId: dto.videoFileId ?? null,
        customFields: (dto.customFields ?? {}) as Prisma.InputJsonValue,
        createdById: userId,
      },
    });
  }

  async update(choirId: string, songId: string, dto: UpdateSongDto) {
    const existing = await this.prisma.song.findFirst({
      where: { id: songId, choirId },
    });

    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    const nextIsKnown = dto.isKnown ?? existing.isKnown;
    const nextLyrics =
      dto.lyrics !== undefined
        ? dto.lyrics?.trim() || null
        : existing.lyrics;

    if (!nextIsKnown && !nextLyrics) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.BUSINESS_RULE_VIOLATION,
      );
    }

    await this.validateOptionalRefs(choirId, {
      audioFileId: dto.audioFileId ?? undefined,
      photoFileId: dto.photoFileId ?? undefined,
      videoFileId: dto.videoFileId ?? undefined,
      templateId: dto.templateId ?? undefined,
    });

    // La mise à jour d'un chant central ne modifie jamais ses copies dans les répertoires
    return this.prisma.song.update({
      where: { id: existing.id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.composer !== undefined
          ? { composer: dto.composer?.trim() ?? null }
          : {}),
        ...(dto.isKnown !== undefined ? { isKnown: dto.isKnown } : {}),
        ...(dto.lyrics !== undefined ? { lyrics: nextLyrics } : {}),
        ...(dto.audioFileId !== undefined
          ? { audioFileId: dto.audioFileId }
          : {}),
        ...(dto.photoFileId !== undefined
          ? { photoFileId: dto.photoFileId }
          : {}),
        ...(dto.videoFileId !== undefined
          ? { videoFileId: dto.videoFileId }
          : {}),
        ...(dto.templateId !== undefined
          ? { templateId: dto.templateId }
          : {}),
        ...(dto.customFields !== undefined
          ? { customFields: dto.customFields as Prisma.InputJsonValue }
          : {}),
      },
    });
  }

  async remove(choirId: string, songId: string): Promise<{ deleted: boolean }> {
    const existing = await this.prisma.song.findFirst({
      where: { id: songId, choirId },
      select: { id: true },
    });

    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    // La contrainte onDelete: SetNull garantit que les copies dans les répertoires sont conservées
    await this.prisma.song.delete({ where: { id: existing.id } });
    return { deleted: true };
  }

  private async validateOptionalRefs(
    choirId: string,
    refs: {
      audioFileId?: string;
      photoFileId?: string;
      videoFileId?: string;
      templateId?: string;
    },
  ): Promise<void> {
    const fileChecks: Array<{
      fileId?: string;
      expectedCategory: FileCategory;
    }> = [
      { fileId: refs.audioFileId, expectedCategory: FileCategory.SONG_AUDIO },
      { fileId: refs.photoFileId, expectedCategory: FileCategory.SONG_PHOTO },
      { fileId: refs.videoFileId, expectedCategory: FileCategory.SONG_VIDEO },
    ];

    for (const check of fileChecks) {
      if (!check.fileId) continue;
      const file = await this.prisma.storedFile.findUnique({
        where: { id: check.fileId },
        select: { id: true, category: true, choirId: true },
      });
      if (
        !file ||
        file.category !== check.expectedCategory ||
        (file.choirId !== null && file.choirId !== choirId)
      ) {
        throw new AppException(
          PublicErrorMessages.INVALID_REQUEST_DATA,
          HttpStatus.BAD_REQUEST,
          ErrorCode.VALIDATION_ERROR,
        );
      }
    }

    if (refs.templateId) {
      const template = await this.prisma.songTemplate.findFirst({
        where: {
          id: refs.templateId,
          OR: [{ choirId: null, isSystem: true }, { choirId }],
        },
        select: { id: true },
      });
      if (!template) {
        throw new AppException(
          PublicErrorMessages.NOT_FOUND,
          HttpStatus.NOT_FOUND,
          ErrorCode.RESOURCE_NOT_FOUND,
        );
      }
    }
  }
}
