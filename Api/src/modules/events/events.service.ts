import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ErrorCode, PublicErrorMessages } from '../../common/constants/error-codes';
import {
  buildPaginationMeta,
  PaginationQueryDto,
} from '../../common/dto/pagination-query.dto';
import { AppException } from '../../common/exceptions/app.exception';
import { PrismaService } from '../../database/prisma.service';
import {
  AddEventProgramItemDto,
  CreateEventDto,
  CreateEventRubricDto,
  UpdateEventDto,
  UpdateEventRubricDto,
} from './dto/events.dto';

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(choirId: string, query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.EventWhereInput = {
      choirId,
      isDeleted: false,
      ...(query.search
        ? { title: { contains: query.search.trim(), mode: 'insensitive' } }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.event.findMany({
        where,
        skip,
        take: limit,
        orderBy: { startsAt: 'desc' },
        include: {
          _count: { select: { rubrics: true, programItems: true } },
        },
      }),
      this.prisma.event.count({ where }),
    ]);

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }

  async getById(choirId: string, eventId: string) {
    const event = await this.prisma.event.findFirst({
      where: { id: eventId, choirId, isDeleted: false },
      include: {
        rubrics: {
          orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
          include: {
            programItems: {
              orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
            },
          },
        },
      },
    });

    if (!event) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    return event;
  }

  async create(choirId: string, userId: string, dto: CreateEventDto) {
    return this.prisma.event.create({
      data: {
        choirId,
        title: dto.title.trim(),
        description: dto.description?.trim() ?? null,
        location: dto.location?.trim() ?? null,
        startsAt: new Date(dto.startsAt),
        endsAt: dto.endsAt ? new Date(dto.endsAt) : null,
        createdById: userId,
      },
    });
  }

  async update(choirId: string, eventId: string, dto: UpdateEventDto) {
    const existing = await this.prisma.event.findFirst({
      where: { id: eventId, choirId, isDeleted: false },
    });

    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    return this.prisma.event.update({
      where: { id: existing.id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() }
          : {}),
        ...(dto.location !== undefined
          ? { location: dto.location.trim() }
          : {}),
        ...(dto.startsAt !== undefined
          ? { startsAt: new Date(dto.startsAt) }
          : {}),
        ...(dto.endsAt !== undefined
          ? { endsAt: dto.endsAt ? new Date(dto.endsAt) : null }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
    });
  }

  async remove(choirId: string, eventId: string): Promise<{ deleted: boolean }> {
    const existing = await this.prisma.event.findFirst({
      where: { id: eventId, choirId, isDeleted: false },
      select: { id: true },
    });

    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    // Suppression logique afin de conserver l'historique du programme musical
    await this.prisma.event.update({
      where: { id: existing.id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
      },
    });

    return { deleted: true };
  }

  async addRubric(
    choirId: string,
    eventId: string,
    dto: CreateEventRubricDto,
  ) {
    const event = await this.prisma.event.findFirst({
      where: { id: eventId, choirId, isDeleted: false },
      select: { id: true },
    });

    if (!event) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    const count = await this.prisma.eventRubric.count({
      where: { eventId: event.id },
    });

    return this.prisma.eventRubric.create({
      data: {
        choirId,
        eventId: event.id,
        title: dto.title.trim(),
        description: dto.description?.trim() ?? null,
        position: dto.position ?? count,
      },
    });
  }

  async updateRubric(
    choirId: string,
    eventId: string,
    rubricId: string,
    dto: UpdateEventRubricDto,
  ) {
    const rubric = await this.prisma.eventRubric.findFirst({
      where: {
        id: rubricId,
        eventId,
        choirId,
        event: { isDeleted: false },
      },
    });

    if (!rubric) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    return this.prisma.eventRubric.update({
      where: { id: rubric.id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() }
          : {}),
        ...(dto.position !== undefined ? { position: dto.position } : {}),
      },
    });
  }

  async removeRubric(
    choirId: string,
    eventId: string,
    rubricId: string,
  ): Promise<{ deleted: boolean }> {
    const rubric = await this.prisma.eventRubric.findFirst({
      where: {
        id: rubricId,
        eventId,
        choirId,
        event: { isDeleted: false },
      },
      include: { _count: { select: { programItems: true } } },
    });

    if (!rubric) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    if (rubric._count.programItems > 0) {
      throw new AppException(
        PublicErrorMessages.CONFLICT,
        HttpStatus.CONFLICT,
        ErrorCode.BUSINESS_RULE_VIOLATION,
      );
    }

    await this.prisma.eventRubric.delete({ where: { id: rubric.id } });
    return { deleted: true };
  }

  async addProgramItem(
    choirId: string,
    eventId: string,
    rubricId: string,
    dto: AddEventProgramItemDto,
  ) {
    const rubric = await this.prisma.eventRubric.findFirst({
      where: {
        id: rubricId,
        eventId,
        choirId,
        event: { isDeleted: false },
      },
      include: {
        event: { select: { id: true, title: true, startsAt: true } },
      },
    });

    if (!rubric) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    const resolved = await this.resolveMusicalSnapshot(choirId, dto);

    const count = await this.prisma.eventProgramItem.count({
      where: { eventRubricId: rubric.id },
    });

    return this.prisma.eventProgramItem.create({
      data: {
        choirId,
        eventId: rubric.event.id,
        eventRubricId: rubric.id,
        repertoireId: resolved.repertoireId,
        repertoireSongId: resolved.repertoireSongId,
        songId: resolved.songId,
        eventTitleSnapshot: rubric.event.title,
        eventDateSnapshot: rubric.event.startsAt,
        rubricTitleSnapshot: rubric.title,
        titleSnapshot: resolved.titleSnapshot,
        lyricsSnapshot: resolved.lyricsSnapshot,
        musicalInfoSnapshot:
          resolved.musicalInfoSnapshot as Prisma.InputJsonValue,
        position: dto.position ?? count,
      },
    });
  }

  async removeProgramItem(
    choirId: string,
    eventId: string,
    itemId: string,
  ): Promise<{ deleted: boolean }> {
    const item = await this.prisma.eventProgramItem.findFirst({
      where: {
        id: itemId,
        eventId,
        choirId,
        event: { isDeleted: false },
      },
      select: { id: true },
    });

    if (!item) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    await this.prisma.eventProgramItem.delete({ where: { id: item.id } });
    return { deleted: true };
  }

  async getProgramHistory(choirId: string, query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.EventProgramItemWhereInput = {
      choirId,
      ...(query.search
        ? {
            OR: [
              {
                eventTitleSnapshot: {
                  contains: query.search.trim(),
                  mode: 'insensitive',
                },
              },
              {
                titleSnapshot: {
                  contains: query.search.trim(),
                  mode: 'insensitive',
                },
              },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.eventProgramItem.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ eventDateSnapshot: 'desc' }, { position: 'asc' }],
        include: {
          event: { select: { id: true, isDeleted: true, deletedAt: true } },
        },
      }),
      this.prisma.eventProgramItem.count({ where }),
    ]);

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }

  private async resolveMusicalSnapshot(
    choirId: string,
    dto: AddEventProgramItemDto,
  ): Promise<{
    repertoireId: string | null;
    repertoireSongId: string | null;
    songId: string | null;
    titleSnapshot: string;
    lyricsSnapshot: string | null;
    musicalInfoSnapshot: Record<string, unknown>;
  }> {
    if (dto.repertoireSongId) {
      const repSong = await this.prisma.repertoireSong.findFirst({
        where: { id: dto.repertoireSongId, choirId },
        include: { repertoire: true },
      });
      if (!repSong) {
        throw new AppException(
          PublicErrorMessages.NOT_FOUND,
          HttpStatus.NOT_FOUND,
          ErrorCode.RESOURCE_NOT_FOUND,
        );
      }
      return {
        repertoireId: repSong.repertoireId,
        repertoireSongId: repSong.id,
        songId: repSong.sourceSongId,
        titleSnapshot: dto.title?.trim() || repSong.title,
        lyricsSnapshot: repSong.lyrics,
        musicalInfoSnapshot: {
          repertoireName: repSong.repertoire.name,
          scale: repSong.scale ?? repSong.repertoire.scale,
          lead: repSong.lead ?? repSong.repertoire.lead,
          chorus: repSong.chorus ?? repSong.repertoire.chorus,
          modulations: repSong.modulations ?? repSong.repertoire.modulations,
          observations: repSong.observations ?? repSong.repertoire.observations,
        },
      };
    }

    if (dto.repertoireId) {
      const rep = await this.prisma.repertoire.findFirst({
        where: { id: dto.repertoireId, choirId },
      });
      if (!rep) {
        throw new AppException(
          PublicErrorMessages.NOT_FOUND,
          HttpStatus.NOT_FOUND,
          ErrorCode.RESOURCE_NOT_FOUND,
        );
      }
      return {
        repertoireId: rep.id,
        repertoireSongId: null,
        songId: null,
        titleSnapshot: dto.title?.trim() || rep.name,
        lyricsSnapshot: null,
        musicalInfoSnapshot: {
          repertoireName: rep.name,
          scale: rep.scale,
          lead: rep.lead,
          chorus: rep.chorus,
          modulations: rep.modulations,
          observations: rep.observations,
        },
      };
    }

    if (dto.songId) {
      const song = await this.prisma.song.findFirst({
        where: { id: dto.songId, choirId },
      });
      if (!song) {
        throw new AppException(
          PublicErrorMessages.NOT_FOUND,
          HttpStatus.NOT_FOUND,
          ErrorCode.RESOURCE_NOT_FOUND,
        );
      }
      return {
        repertoireId: null,
        repertoireSongId: null,
        songId: song.id,
        titleSnapshot: dto.title?.trim() || song.title,
        lyricsSnapshot: song.lyrics,
        musicalInfoSnapshot: {
          composer: song.composer,
          customFields: song.customFields,
        },
      };
    }

    if (!dto.title?.trim()) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_ERROR,
      );
    }

    return {
      repertoireId: null,
      repertoireSongId: null,
      songId: null,
      titleSnapshot: dto.title.trim(),
      lyricsSnapshot: null,
      musicalInfoSnapshot: {},
    };
  }
}
