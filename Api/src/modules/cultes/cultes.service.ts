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
  AddCulteProgramItemDto,
  CreateCulteProgramDto,
  CreateCulteRubricTemplateDto,
  ReorderCulteRubricsDto,
  UpdateCulteProgramDto,
  UpdateCulteRubricTemplateDto,
} from './dto/cultes.dto';

@Injectable()
export class CultesService {
  constructor(private readonly prisma: PrismaService) {}

  async listCommonRubrics(choirId: string) {
    return this.prisma.culteRubricTemplate.findMany({
      where: { choirId, isActive: true },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createCommonRubric(
    choirId: string,
    userId: string,
    dto: CreateCulteRubricTemplateDto,
  ) {
    const count = await this.prisma.culteRubricTemplate.count({
      where: { choirId, isActive: true },
    });

    return this.prisma.culteRubricTemplate.create({
      data: {
        choirId,
        title: dto.title.trim(),
        description: dto.description?.trim() ?? null,
        position: dto.position ?? count,
        isActive: true,
        createdById: userId,
      },
    });
  }

  async updateCommonRubric(
    choirId: string,
    rubricId: string,
    dto: UpdateCulteRubricTemplateDto,
  ) {
    const existing = await this.prisma.culteRubricTemplate.findFirst({
      where: { id: rubricId, choirId, isActive: true },
    });

    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    // Ne modifie pas les snapshots déjà créés dans les anciens cultes
    return this.prisma.culteRubricTemplate.update({
      where: { id: existing.id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() }
          : {}),
      },
    });
  }

  async reorderCommonRubrics(choirId: string, dto: ReorderCulteRubricsDto) {
    const active = await this.prisma.culteRubricTemplate.findMany({
      where: { choirId, isActive: true },
      select: { id: true },
    });

    const activeIds = new Set(active.map((r) => r.id));
    if (
      dto.orderedRubricIds.length !== activeIds.size ||
      !dto.orderedRubricIds.every((id) => activeIds.has(id))
    ) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_ERROR,
      );
    }

    await this.prisma.$transaction(
      dto.orderedRubricIds.map((id, index) =>
        this.prisma.culteRubricTemplate.update({
          where: { id },
          data: { position: index },
        }),
      ),
    );

    return { reordered: true };
  }

  async removeCommonRubric(
    choirId: string,
    rubricId: string,
  ): Promise<{ deleted: boolean }> {
    const existing = await this.prisma.culteRubricTemplate.findFirst({
      where: { id: rubricId, choirId, isActive: true },
      select: { id: true },
    });

    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    await this.prisma.culteRubricTemplate.update({
      where: { id: existing.id },
      data: { isActive: false },
    });

    return { deleted: true };
  }

  async listPrograms(choirId: string, query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.CulteProgramWhereInput = {
      choirId,
      ...(query.search
        ? { title: { contains: query.search.trim(), mode: 'insensitive' } }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.culteProgram.findMany({
        where,
        skip,
        take: limit,
        orderBy: { culteDate: 'desc' },
        include: {
          _count: { select: { rubrics: true, items: true } },
        },
      }),
      this.prisma.culteProgram.count({ where }),
    ]);

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }

  async getProgram(choirId: string, culteId: string) {
    const program = await this.prisma.culteProgram.findFirst({
      where: { id: culteId, choirId },
      include: {
        rubrics: {
          orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
          include: {
            items: {
              orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
            },
          },
        },
      },
    });

    if (!program) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    return program;
  }

  async createProgram(
    choirId: string,
    userId: string,
    dto: CreateCulteProgramDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const program = await tx.culteProgram.create({
        data: {
          choirId,
          title: dto.title.trim(),
          culteDate: new Date(dto.culteDate),
          location: dto.location?.trim() ?? null,
          notes: dto.notes?.trim() ?? null,
          createdById: userId,
        },
      });

      const activeTemplates = await tx.culteRubricTemplate.findMany({
        where: { choirId, isActive: true },
        orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
      });

      if (activeTemplates.length > 0) {
        await tx.culteProgramRubric.createMany({
          data: activeTemplates.map((tpl) => ({
            choirId,
            culteProgramId: program.id,
            sourceTemplateId: tpl.id,
            title: tpl.title,
            description: tpl.description,
            position: tpl.position,
          })),
        });
      }

      return tx.culteProgram.findUnique({
        where: { id: program.id },
        include: {
          rubrics: { orderBy: { position: 'asc' } },
        },
      });
    });
  }

  async updateProgram(
    choirId: string,
    culteId: string,
    dto: UpdateCulteProgramDto,
  ) {
    const existing = await this.prisma.culteProgram.findFirst({
      where: { id: culteId, choirId },
    });

    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    return this.prisma.culteProgram.update({
      where: { id: existing.id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.culteDate !== undefined
          ? { culteDate: new Date(dto.culteDate) }
          : {}),
        ...(dto.location !== undefined
          ? { location: dto.location.trim() }
          : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes.trim() } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
    });
  }

  async removeProgram(
    choirId: string,
    culteId: string,
  ): Promise<{ deleted: boolean }> {
    const existing = await this.prisma.culteProgram.findFirst({
      where: { id: culteId, choirId },
      select: { id: true },
    });

    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    await this.prisma.culteProgram.delete({ where: { id: existing.id } });
    return { deleted: true };
  }

  async addItemToRubric(
    choirId: string,
    culteId: string,
    rubricId: string,
    userId: string,
    dto: AddCulteProgramItemDto,
  ) {
    const rubric = await this.prisma.culteProgramRubric.findFirst({
      where: { id: rubricId, culteProgramId: culteId, choirId },
    });

    if (!rubric) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    let repertoireId: string | null = null;
    let repertoireSongId: string | null = null;
    let songId: string | null = null;
    let titleSnapshot = dto.title?.trim() ?? '';
    let musicalInfoSnapshot: Record<string, unknown> = {};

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
      repertoireId = repSong.repertoireId;
      repertoireSongId = repSong.id;
      songId = repSong.sourceSongId;
      titleSnapshot = titleSnapshot || repSong.title;
      musicalInfoSnapshot = {
        repertoireName: repSong.repertoire.name,
        scale: repSong.scale ?? repSong.repertoire.scale,
        lead: repSong.lead ?? repSong.repertoire.lead,
        chorus: repSong.chorus ?? repSong.repertoire.chorus,
        modulations: repSong.modulations ?? repSong.repertoire.modulations,
        observations: repSong.observations ?? repSong.repertoire.observations,
      };
    } else if (dto.repertoireId) {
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
      repertoireId = rep.id;
      titleSnapshot = titleSnapshot || rep.name;
      musicalInfoSnapshot = {
        repertoireName: rep.name,
        scale: rep.scale,
        lead: rep.lead,
        chorus: rep.chorus,
        modulations: rep.modulations,
        observations: rep.observations,
      };
    } else if (dto.songId) {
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
      songId = song.id;
      titleSnapshot = titleSnapshot || song.title;
      musicalInfoSnapshot = {
        composer: song.composer,
        customFields: song.customFields,
      };
    }

    if (!titleSnapshot) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_ERROR,
      );
    }

    const count = await this.prisma.culteProgramItem.count({
      where: { culteProgramRubricId: rubric.id },
    });

    return this.prisma.culteProgramItem.create({
      data: {
        choirId,
        culteProgramId: culteId,
        culteProgramRubricId: rubric.id,
        repertoireId,
        repertoireSongId,
        songId,
        titleSnapshot,
        musicalInfoSnapshot: musicalInfoSnapshot as Prisma.InputJsonValue,
        position: dto.position ?? count,
        addedById: userId,
      },
    });
  }

  async removeItem(
    choirId: string,
    culteId: string,
    itemId: string,
  ): Promise<{ deleted: boolean }> {
    const item = await this.prisma.culteProgramItem.findFirst({
      where: { id: itemId, culteProgramId: culteId, choirId },
      select: { id: true },
    });

    if (!item) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    await this.prisma.culteProgramItem.delete({ where: { id: item.id } });
    return { deleted: true };
  }
}
