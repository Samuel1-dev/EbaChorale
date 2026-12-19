import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma, RecurrenceFrequency } from '@prisma/client';
import { ErrorCode, PublicErrorMessages } from '../../common/constants/error-codes';
import {
  buildPaginationMeta,
  PaginationQueryDto,
} from '../../common/dto/pagination-query.dto';
import { AppException } from '../../common/exceptions/app.exception';
import { PrismaService } from '../../database/prisma.service';
import {
  CreateManualRehearsalDto,
  CreateRehearsalScheduleDto,
  GenerateRehearsalsDto,
  UpdateRehearsalDto,
} from './dto/rehearsals.dto';

@Injectable()
export class RehearsalsService {
  constructor(private readonly prisma: PrismaService) {}

  async listSchedules(choirId: string) {
    return this.prisma.rehearsalSchedule.findMany({
      where: { choirId, isActive: true },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });
  }

  async createSchedule(
    choirId: string,
    userId: string,
    dto: CreateRehearsalScheduleDto,
  ) {
    return this.prisma.rehearsalSchedule.create({
      data: {
        choirId,
        title: dto.title.trim(),
        description: dto.description?.trim() ?? null,
        dayOfWeek: dto.dayOfWeek,
        startTime: dto.startTime,
        endTime: dto.endTime,
        location: dto.location?.trim() ?? null,
        frequency: dto.frequency,
        startsOn: new Date(dto.startsOn),
        endsOn: dto.endsOn ? new Date(dto.endsOn) : null,
        isActive: true,
        createdById: userId,
      },
    });
  }

  async deactivateSchedule(
    choirId: string,
    scheduleId: string,
  ): Promise<{ deactivated: boolean }> {
    const existing = await this.prisma.rehearsalSchedule.findFirst({
      where: { id: scheduleId, choirId },
      select: { id: true },
    });

    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    await this.prisma.rehearsalSchedule.update({
      where: { id: existing.id },
      data: { isActive: false },
    });

    return { deactivated: true };
  }

  async generateFromSchedule(
    choirId: string,
    scheduleId: string,
    userId: string,
    dto: GenerateRehearsalsDto,
  ) {
    const schedule = await this.prisma.rehearsalSchedule.findFirst({
      where: { id: scheduleId, choirId, isActive: true },
    });

    if (!schedule) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    const from = new Date(dto.fromDate);
    const to = new Date(dto.toDate);
    if (to < from) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_ERROR,
      );
    }

    const rangeStart = from > schedule.startsOn ? from : schedule.startsOn;
    const rangeEnd =
      schedule.endsOn && schedule.endsOn < to ? schedule.endsOn : to;

    const [startH, startM] = schedule.startTime.split(':').map(Number);
    const [endH, endM] = schedule.endTime.split(':').map(Number);

    const candidateDates: Array<{ startsAt: Date; endsAt: Date }> = [];
    const cursor = new Date(rangeStart);
    cursor.setUTCHours(0, 0, 0, 0);

    // Aligner sur le premier jour de semaine correspondant
    while (cursor.getUTCDay() !== schedule.dayOfWeek && cursor <= rangeEnd) {
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    const stepDays =
      schedule.frequency === RecurrenceFrequency.BIWEEKLY ? 14 : 7;

    while (cursor <= rangeEnd && candidateDates.length < 100) {
      const startsAt = new Date(cursor);
      startsAt.setUTCHours(startH, startM, 0, 0);

      const endsAt = new Date(cursor);
      endsAt.setUTCHours(endH, endM, 0, 0);
      if (endsAt <= startsAt) {
        endsAt.setUTCDate(endsAt.getUTCDate() + 1);
      }

      if (startsAt >= rangeStart && startsAt <= rangeEnd) {
        candidateDates.push({ startsAt, endsAt });
      }

      if (schedule.frequency === RecurrenceFrequency.MONTHLY) {
        cursor.setUTCMonth(cursor.getUTCMonth() + 1);
      } else {
        cursor.setUTCDate(cursor.getUTCDate() + stepDays);
      }
    }

    if (candidateDates.length === 0) {
      return { createdCount: 0, rehearsals: [] };
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.rehearsal.findMany({
        where: {
          choirId,
          scheduleId: schedule.id,
          startsAt: { in: candidateDates.map((d) => d.startsAt) },
        },
        select: { startsAt: true },
      });

      const existingSet = new Set(
        existing.map((e) => e.startsAt.toISOString()),
      );

      const toInsert = candidateDates.filter(
        (d) => !existingSet.has(d.startsAt.toISOString()),
      );

      const results = [];
      for (const slot of toInsert) {
        const createdItem = await tx.rehearsal.create({
          data: {
            choirId,
            scheduleId: schedule.id,
            title: schedule.title,
            description: schedule.description,
            location: schedule.location,
            startsAt: slot.startsAt,
            endsAt: slot.endsAt,
            isManual: false,
            createdById: userId,
          },
        });
        results.push(createdItem);
      }
      return results;
    });

    return { createdCount: created.length, rehearsals: created };
  }

  async listRehearsals(choirId: string, query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 15;
    const skip = (page - 1) * limit;

    const where: Prisma.RehearsalWhereInput = {
      choirId,
      ...(query.search
        ? { title: { contains: query.search.trim(), mode: 'insensitive' } }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.rehearsal.findMany({
        where,
        skip,
        take: limit,
        orderBy: { startsAt: 'desc' },
      }),
      this.prisma.rehearsal.count({ where }),
    ]);

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }

  async createManual(
    choirId: string,
    userId: string,
    dto: CreateManualRehearsalDto,
  ) {
    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);

    if (endsAt <= startsAt) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_ERROR,
      );
    }

    return this.prisma.rehearsal.create({
      data: {
        choirId,
        title: dto.title.trim(),
        description: dto.description?.trim() ?? null,
        location: dto.location?.trim() ?? null,
        startsAt,
        endsAt,
        isManual: true,
        createdById: userId,
      },
    });
  }

  async updateRehearsal(
    choirId: string,
    rehearsalId: string,
    dto: UpdateRehearsalDto,
  ) {
    const existing = await this.prisma.rehearsal.findFirst({
      where: { id: rehearsalId, choirId },
    });

    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    const startsAt = dto.startsAt ? new Date(dto.startsAt) : existing.startsAt;
    const endsAt = dto.endsAt ? new Date(dto.endsAt) : existing.endsAt;
    if (endsAt <= startsAt) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_ERROR,
      );
    }

    return this.prisma.rehearsal.update({
      where: { id: existing.id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() }
          : {}),
        ...(dto.location !== undefined
          ? { location: dto.location.trim() }
          : {}),
        startsAt,
        endsAt,
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
    });
  }
}
