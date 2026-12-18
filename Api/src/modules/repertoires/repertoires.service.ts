import { HttpStatus, Injectable } from '@nestjs/common';
import { FileCategory, Prisma } from '@prisma/client';
import { ErrorCode, PublicErrorMessages } from '../../common/constants/error-codes';
import { buildPaginationMeta } from '../../common/dto/pagination-query.dto';
import { AppException } from '../../common/exceptions/app.exception';
import { PrismaService } from '../../database/prisma.service';
import {
  AddSongToRepertoireDto,
  CreateRepertoireDto,
  ListRepertoiresQueryDto,
  ReorderRepertoireSongsDto,
  UpdateRepertoireDto,
  UpdateRepertoireSongDto,
} from './dto/repertoires.dto';

@Injectable()
export class RepertoiresService {
  constructor(private readonly prisma: PrismaService) {}

  async list(choirId: string, query: ListRepertoiresQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.RepertoireWhereInput = {
      choirId,
      ...(query.typeId ? { typeId: query.typeId } : {}),
      ...(query.search
        ? { name: { contains: query.search.trim(), mode: 'insensitive' } }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.repertoire.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: 'asc' },
        include: {
          type: {
            select: {
              id: true,
              name: true,
              theme: { select: { id: true, name: true } },
            },
          },
          _count: { select: { songs: true } },
        },
      }),
      this.prisma.repertoire.count({ where }),
    ]);

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }

  async getById(choirId: string, repertoireId: string) {
    const repertoire = await this.prisma.repertoire.findFirst({
      where: { id: repertoireId, choirId },
      include: {
        type: {
          select: {
            id: true,
            name: true,
            theme: { select: { id: true, name: true } },
          },
        },
        songs: {
          orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
        },
      },
    });

    if (!repertoire) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    return repertoire;
  }

  async create(choirId: string, userId: string, dto: CreateRepertoireDto) {
    const type = await this.prisma.musicType.findFirst({
      where: { id: dto.typeId, choirId },
      select: { id: true },
    });

    if (!type) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    return this.prisma.repertoire.create({
      data: {
        choirId,
        typeId: type.id,
        name: dto.name.trim(),
        description: dto.description?.trim() ?? null,
        scale: dto.scale?.trim() ?? null,
        lead: dto.lead?.trim() ?? null,
        chorus: dto.chorus?.trim() ?? null,
        modulations: dto.modulations?.trim() ?? null,
        observations: dto.observations?.trim() ?? null,
        customMusicalFields: (dto.customMusicalFields ??
          {}) as Prisma.InputJsonValue,
        createdById: userId,
      },
    });
  }

  async update(
    choirId: string,
    repertoireId: string,
    dto: UpdateRepertoireDto,
  ) {
    const existing = await this.prisma.repertoire.findFirst({
      where: { id: repertoireId, choirId },
    });

    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    if (dto.typeId) {
      const type = await this.prisma.musicType.findFirst({
        where: { id: dto.typeId, choirId },
        select: { id: true },
      });
      if (!type) {
        throw new AppException(
          PublicErrorMessages.NOT_FOUND,
          HttpStatus.NOT_FOUND,
          ErrorCode.RESOURCE_NOT_FOUND,
        );
      }
    }

    return this.prisma.repertoire.update({
      where: { id: existing.id },
      data: {
        ...(dto.typeId !== undefined ? { typeId: dto.typeId } : {}),
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() }
          : {}),
        ...(dto.scale !== undefined ? { scale: dto.scale.trim() } : {}),
        ...(dto.lead !== undefined ? { lead: dto.lead.trim() } : {}),
        ...(dto.chorus !== undefined ? { chorus: dto.chorus.trim() } : {}),
        ...(dto.modulations !== undefined
          ? { modulations: dto.modulations.trim() }
          : {}),
        ...(dto.observations !== undefined
          ? { observations: dto.observations.trim() }
          : {}),
        ...(dto.customMusicalFields !== undefined
          ? {
              customMusicalFields:
                dto.customMusicalFields as Prisma.InputJsonValue,
            }
          : {}),
      },
    });
  }

  async remove(
    choirId: string,
    repertoireId: string,
  ): Promise<{ deleted: boolean }> {
    const existing = await this.prisma.repertoire.findFirst({
      where: { id: repertoireId, choirId },
      select: { id: true },
    });

    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    await this.prisma.repertoire.delete({ where: { id: existing.id } });
    return { deleted: true };
  }

  async addSongCopy(
    choirId: string,
    repertoireId: string,
    userId: string,
    dto: AddSongToRepertoireDto,
  ) {
    const repertoire = await this.prisma.repertoire.findFirst({
      where: { id: repertoireId, choirId },
      select: { id: true },
    });

    if (!repertoire) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    let sourceSong: {
      id: string;
      title: string;
      composer: string | null;
      isKnown: boolean;
      lyrics: string | null;
      audioFileId: string | null;
      photoFileId: string | null;
      videoFileId: string | null;
      customFields: Prisma.JsonValue;
    } | null = null;

    if (dto.sourceSongId) {
      sourceSong = await this.prisma.song.findFirst({
        where: { id: dto.sourceSongId, choirId },
        select: {
          id: true,
          title: true,
          composer: true,
          isKnown: true,
          lyrics: true,
          audioFileId: true,
          photoFileId: true,
          videoFileId: true,
          customFields: true,
        },
      });
      if (!sourceSong) {
        throw new AppException(
          PublicErrorMessages.NOT_FOUND,
          HttpStatus.NOT_FOUND,
          ErrorCode.RESOURCE_NOT_FOUND,
        );
      }
    }

    const title = (dto.title ?? sourceSong?.title)?.trim();
    if (!title) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_ERROR,
      );
    }

    const isKnown = dto.isKnown ?? sourceSong?.isKnown ?? true;
    const lyrics =
      dto.lyrics !== undefined
        ? dto.lyrics.trim() || null
        : sourceSong?.lyrics ?? null;

    if (!isKnown && !lyrics) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.BUSINESS_RULE_VIOLATION,
      );
    }

    await this.validateMediaRefs(choirId, {
      audioFileId: dto.audioFileId,
      photoFileId: dto.photoFileId,
      videoFileId: dto.videoFileId,
    });

    const count = await this.prisma.repertoireSong.count({
      where: { repertoireId: repertoire.id },
    });

    // Copie indépendante du chant central
    return this.prisma.repertoireSong.create({
      data: {
        choirId,
        repertoireId: repertoire.id,
        sourceSongId: sourceSong?.id ?? null,
        title,
        composer:
          dto.composer !== undefined
            ? dto.composer.trim()
            : sourceSong?.composer ?? null,
        isKnown,
        lyrics,
        audioFileId:
          dto.audioFileId !== undefined
            ? dto.audioFileId
            : sourceSong?.audioFileId ?? null,
        photoFileId:
          dto.photoFileId !== undefined
            ? dto.photoFileId
            : sourceSong?.photoFileId ?? null,
        videoFileId:
          dto.videoFileId !== undefined
            ? dto.videoFileId
            : sourceSong?.videoFileId ?? null,
        customFields: ((dto.customFields ?? sourceSong?.customFields ?? {}) as Prisma.InputJsonValue),
        scale: dto.scale?.trim() ?? null,
        lead: dto.lead?.trim() ?? null,
        chorus: dto.chorus?.trim() ?? null,
        modulations: dto.modulations?.trim() ?? null,
        observations: dto.observations?.trim() ?? null,
        position: dto.position ?? count,
        addedById: userId,
      },
    });
  }

  async updateSongCopy(
    choirId: string,
    repertoireId: string,
    repertoireSongId: string,
    dto: UpdateRepertoireSongDto,
  ) {
    const existing = await this.prisma.repertoireSong.findFirst({
      where: { id: repertoireSongId, repertoireId, choirId },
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

    await this.validateMediaRefs(choirId, {
      audioFileId: dto.audioFileId ?? undefined,
      photoFileId: dto.photoFileId ?? undefined,
      videoFileId: dto.videoFileId ?? undefined,
    });

    return this.prisma.repertoireSong.update({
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
        ...(dto.customFields !== undefined
          ? { customFields: dto.customFields as Prisma.InputJsonValue }
          : {}),
        ...(dto.scale !== undefined ? { scale: dto.scale.trim() } : {}),
        ...(dto.lead !== undefined ? { lead: dto.lead.trim() } : {}),
        ...(dto.chorus !== undefined ? { chorus: dto.chorus.trim() } : {}),
        ...(dto.modulations !== undefined
          ? { modulations: dto.modulations.trim() }
          : {}),
        ...(dto.observations !== undefined
          ? { observations: dto.observations.trim() }
          : {}),
      },
    });
  }

  async reorderSongs(
    choirId: string,
    repertoireId: string,
    dto: ReorderRepertoireSongsDto,
  ) {
    const existing = await this.prisma.repertoireSong.findMany({
      where: { repertoireId, choirId },
      select: { id: true },
    });

    const existingIds = new Set(existing.map((s) => s.id));
    if (
      dto.orderedSongIds.length !== existingIds.size ||
      !dto.orderedSongIds.every((id) => existingIds.has(id))
    ) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_ERROR,
      );
    }

    await this.prisma.$transaction(
      dto.orderedSongIds.map((id, index) =>
        this.prisma.repertoireSong.update({
          where: { id },
          data: { position: index },
        }),
      ),
    );

    return { reordered: true };
  }

  async removeSongCopy(
    choirId: string,
    repertoireId: string,
    repertoireSongId: string,
  ): Promise<{ deleted: boolean }> {
    const existing = await this.prisma.repertoireSong.findFirst({
      where: { id: repertoireSongId, repertoireId, choirId },
      select: { id: true },
    });

    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    await this.prisma.repertoireSong.delete({ where: { id: existing.id } });
    return { deleted: true };
  }

  private async validateMediaRefs(
    choirId: string,
    refs: {
      audioFileId?: string;
      photoFileId?: string;
      videoFileId?: string;
    },
  ): Promise<void> {
    const checks: Array<{ fileId?: string; expectedCategory: FileCategory }> = [
      { fileId: refs.audioFileId, expectedCategory: FileCategory.SONG_AUDIO },
      { fileId: refs.photoFileId, expectedCategory: FileCategory.SONG_PHOTO },
      { fileId: refs.videoFileId, expectedCategory: FileCategory.SONG_VIDEO },
    ];

    for (const check of checks) {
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
  }
}
