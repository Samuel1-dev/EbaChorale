import { HttpStatus, Injectable } from '@nestjs/common';
import {
  AbsenceCode,
  AbsenceDeclarationStatus,
  AttendanceStatus,
  MembershipStatus,
  Prisma,
} from '@prisma/client';
import { ErrorCode, PublicErrorMessages } from '../../common/constants/error-codes';
import {
  buildPaginationMeta,
  PaginationQueryDto,
} from '../../common/dto/pagination-query.dto';
import { AppException } from '../../common/exceptions/app.exception';
import { AuditLogService } from '../../common/services/audit-log.service';
import { PrismaService } from '../../database/prisma.service';
import {
  DecideAbsenceDto,
  DeclareAbsenceDto,
  ListDeclarationsQueryDto,
  MarkAttendanceBatchDto,
} from './dto/attendance.dto';

@Injectable()
export class AttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  async getRehearsalAttendance(choirId: string, rehearsalId: string) {
    const rehearsal = await this.prisma.rehearsal.findFirst({
      where: { id: rehearsalId, choirId },
      select: { id: true, title: true, startsAt: true, endsAt: true, status: true },
    });

    if (!rehearsal) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    const records = await this.prisma.attendanceRecord.findMany({
      where: { choirId, rehearsalId },
      include: {
        membership: {
          select: {
            id: true,
            memberNameSnapshot: true,
            role: true,
            voicePart: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return { rehearsal, records };
  }

  async markAttendanceBatch(
    choirId: string,
    rehearsalId: string,
    actorUserId: string,
    dto: MarkAttendanceBatchDto,
  ) {
    const rehearsal = await this.prisma.rehearsal.findFirst({
      where: { id: rehearsalId, choirId },
      select: { id: true },
    });

    if (!rehearsal) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    const membershipIds = dto.records.map((r) => r.membershipId);
    const validMemberships = await this.prisma.choirMembership.findMany({
      where: {
        id: { in: membershipIds },
        choirId,
        status: MembershipStatus.ACTIVE,
      },
      select: { id: true },
    });

    const validSet = new Set(validMemberships.map((m) => m.id));
    if (!membershipIds.every((id) => validSet.has(id))) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_ERROR,
      );
    }

    const declarations = await this.prisma.absenceDeclaration.findMany({
      where: {
        choirId,
        rehearsalId,
        membershipId: { in: membershipIds },
      },
    });
    const declarationByMembership = new Map(
      declarations.map((d) => [d.membershipId, d]),
    );

    const now = new Date();
    const results = await this.prisma.$transaction(async (tx) => {
      const saved = [];
      for (const item of dto.records) {
        const decl = declarationByMembership.get(item.membershipId);
        let absenceCode: AbsenceCode | null = null;
        let isJustified = false;

        if (item.status === AttendanceStatus.ABSENT) {
          if (decl && decl.status === AbsenceDeclarationStatus.APPROVED) {
            absenceCode = AbsenceCode.MV;
            isJustified = true;
          } else if (decl && decl.status === AbsenceDeclarationStatus.REJECTED) {
            absenceCode = decl.assignedCode; // MNV ou SA
            isJustified = false;
          } else {
            // Absence non déclarée ou en attente -> SA (non justifiée)
            absenceCode = AbsenceCode.SA;
            isJustified = false;
          }
        }

        const record = await tx.attendanceRecord.upsert({
          where: {
            rehearsalId_membershipId: {
              rehearsalId,
              membershipId: item.membershipId,
            },
          },
          update: {
            status: item.status,
            absenceCode,
            isJustified,
            reason: item.reason?.trim() ?? decl?.reason ?? null,
            markedById: actorUserId,
            markedAt: now,
          },
          create: {
            choirId,
            rehearsalId,
            membershipId: item.membershipId,
            status: item.status,
            absenceCode,
            isJustified,
            reason: item.reason?.trim() ?? decl?.reason ?? null,
            markedById: actorUserId,
            markedAt: now,
          },
        });
        saved.push(record);
      }
      return saved;
    });

    return results;
  }

  async declareAbsence(
    choirId: string,
    rehearsalId: string,
    membershipId: string,
    userId: string,
    dto: DeclareAbsenceDto,
  ) {
    const rehearsal = await this.prisma.rehearsal.findFirst({
      where: { id: rehearsalId, choirId },
      select: { id: true },
    });

    if (!rehearsal) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    const existing = await this.prisma.absenceDeclaration.findUnique({
      where: {
        rehearsalId_membershipId: {
          rehearsalId,
          membershipId,
        },
      },
    });

    if (existing && existing.status !== AbsenceDeclarationStatus.PENDING) {
      throw new AppException(
        PublicErrorMessages.CONFLICT,
        HttpStatus.CONFLICT,
        ErrorCode.BUSINESS_RULE_VIOLATION,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const declaration = existing
        ? await tx.absenceDeclaration.update({
            where: { id: existing.id },
            data: {
              reason: dto.reason.trim(),
              attachmentFileId: dto.attachmentFileId ?? existing.attachmentFileId,
            },
          })
        : await tx.absenceDeclaration.create({
            data: {
              choirId,
              rehearsalId,
              membershipId,
              reason: dto.reason.trim(),
              attachmentFileId: dto.attachmentFileId ?? null,
              status: AbsenceDeclarationStatus.PENDING,
              assignedCode: AbsenceCode.SA,
            },
          });

      await tx.absenceDecisionHistory.create({
        data: {
          choirId,
          declarationId: declaration.id,
          previousStatus: existing?.status ?? null,
          newStatus: AbsenceDeclarationStatus.PENDING,
          previousCode: existing?.assignedCode ?? null,
          newCode: AbsenceCode.SA,
          comment: dto.reason.trim(),
          actorId: userId,
        },
      });

      return declaration;
    });
  }

  async listDeclarations(choirId: string, query: ListDeclarationsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 15;
    const skip = (page - 1) * limit;

    const where: Prisma.AbsenceDeclarationWhereInput = {
      choirId,
      ...(query.status ? { status: query.status } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.absenceDeclaration.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          membership: {
            select: {
              id: true,
              memberNameSnapshot: true,
              role: true,
              voicePart: true,
            },
          },
          rehearsal: {
            select: { id: true, title: true, startsAt: true },
          },
        },
      }),
      this.prisma.absenceDeclaration.count({ where }),
    ]);

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }

  async decideDeclaration(
    choirId: string,
    declarationId: string,
    actorUserId: string,
    dto: DecideAbsenceDto,
    meta: { requestId?: string; ipAddress?: string },
  ) {
    const declaration = await this.prisma.absenceDeclaration.findFirst({
      where: { id: declarationId, choirId },
    });

    if (!declaration) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    const isApproved = dto.decision === AbsenceDeclarationStatus.APPROVED;
    const newStatus = isApproved
      ? AbsenceDeclarationStatus.APPROVED
      : AbsenceDeclarationStatus.REJECTED;

    // Règle métier : MV = justifiée, MNV et SA = non justifiées
    const newCode = isApproved
      ? AbsenceCode.MV
      : dto.absenceCode === AbsenceCode.SA
        ? AbsenceCode.SA
        : AbsenceCode.MNV;

    const isJustified = newCode === AbsenceCode.MV;
    const now = new Date();

    const updated = await this.prisma.$transaction(async (tx) => {
      const updatedDecl = await tx.absenceDeclaration.update({
        where: { id: declaration.id },
        data: {
          status: newStatus,
          assignedCode: newCode,
          decisionComment: dto.comment?.trim() ?? null,
          decidedById: actorUserId,
          decidedAt: now,
        },
      });

      const attendanceRecord = await tx.attendanceRecord.upsert({
        where: {
          rehearsalId_membershipId: {
            rehearsalId: declaration.rehearsalId,
            membershipId: declaration.membershipId,
          },
        },
        update: {
          status: AttendanceStatus.ABSENT,
          absenceCode: newCode,
          isJustified,
          reason: declaration.reason,
          markedById: actorUserId,
          markedAt: now,
        },
        create: {
          choirId,
          rehearsalId: declaration.rehearsalId,
          membershipId: declaration.membershipId,
          status: AttendanceStatus.ABSENT,
          absenceCode: newCode,
          isJustified,
          reason: declaration.reason,
          markedById: actorUserId,
          markedAt: now,
        },
      });

      await tx.absenceDecisionHistory.create({
        data: {
          choirId,
          declarationId: declaration.id,
          attendanceRecordId: attendanceRecord.id,
          previousStatus: declaration.status,
          newStatus,
          previousCode: declaration.assignedCode,
          newCode,
          comment: dto.comment?.trim() ?? null,
          actorId: actorUserId,
        },
      });

      return updatedDecl;
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId,
      choirId,
      action: 'ABSENCE_DECISION_RECORDED',
      targetType: 'AbsenceDeclaration',
      targetId: declaration.id,
      ipAddress: meta.ipAddress,
      metadata: { decision: newStatus, code: newCode, isJustified },
    });

    return updated;
  }

  async getDeclarationHistory(choirId: string, declarationId: string) {
    const declaration = await this.prisma.absenceDeclaration.findFirst({
      where: { id: declarationId, choirId },
      select: { id: true },
    });

    if (!declaration) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    return this.prisma.absenceDecisionHistory.findMany({
      where: { choirId, declarationId: declaration.id },
      orderBy: { createdAt: 'asc' },
    });
  }

  async getMyAttendance(
    choirId: string,
    membershipId: string,
    query: PaginationQueryDto = {},
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 15;
    const skip = (page - 1) * limit;
    const where: Prisma.AttendanceRecordWhereInput = { choirId, membershipId };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.attendanceRecord.findMany({
        where,
        skip,
        take: limit,
        orderBy: { markedAt: 'desc' },
        include: {
          rehearsal: {
            select: { id: true, title: true, startsAt: true, endsAt: true },
          },
        },
      }),
      this.prisma.attendanceRecord.count({ where }),
    ]);

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
