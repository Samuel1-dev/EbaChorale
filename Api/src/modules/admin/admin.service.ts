import { HttpStatus, Injectable } from '@nestjs/common';
import {
  ChoirRole,
  MembershipStatus,
  Prisma,
  RefreshTokenStatus,
  SessionStatus,
  UserStatus,
} from '@prisma/client';
import { ErrorCode, PublicErrorMessages } from '../../common/constants/error-codes';
import { buildPaginationMeta } from '../../common/dto/pagination-query.dto';
import { AppException } from '../../common/exceptions/app.exception';
import { AuditLogService } from '../../common/services/audit-log.service';
import { PrismaService } from '../../database/prisma.service';
import {
  AdminAssignPresidentDto,
  AdminAuditLogsQueryDto,
  AdminListUsersQueryDto,
  AdminUpdateChoirDto,
  AdminUpdateUserStatusDto,
} from './dto/admin.dto';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  async getDashboard() {
    const [choirs, totalUsers, activeUsers, activeSessions] =
      await this.prisma.$transaction([
        this.prisma.choir.findMany({
          orderBy: { name: 'asc' },
          include: {
            _count: {
              select: {
                memberships: true,
                songs: true,
                events: true,
                rehearsals: true,
                contributionCampaigns: true,
              },
            },
          },
        }),
        this.prisma.user.count(),
        this.prisma.user.count({ where: { status: UserStatus.ACTIVE } }),
        this.prisma.session.count({
          where: { status: SessionStatus.ACTIVE, expiresAt: { gt: new Date() } },
        }),
      ]);

    return {
      totalUsers,
      activeUsers,
      activeSessions,
      choirs,
    };
  }

  async listUsers(query: AdminListUsersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.UserWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              {
                firstName: {
                  contains: query.search.trim(),
                  mode: 'insensitive',
                },
              },
              {
                lastName: {
                  contains: query.search.trim(),
                  mode: 'insensitive',
                },
              },
              {
                email: { contains: query.search.trim(), mode: 'insensitive' },
              },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          gender: true,
          isEmailVerified: true,
          isSuperAdmin: true,
          status: true,
          lastLoginAt: true,
          createdAt: true,
          _count: { select: { memberships: true } },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }

  async updateUserStatus(
    targetUserId: string,
    adminUserId: string,
    dto: AdminUpdateUserStatusDto,
    meta: { requestId?: string; ipAddress?: string },
  ) {
    if (targetUserId === adminUserId) {
      throw new AppException(
        PublicErrorMessages.FORBIDDEN,
        HttpStatus.FORBIDDEN,
        ErrorCode.FORBIDDEN,
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, isSuperAdmin: true },
    });

    if (!user) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    if (user.isSuperAdmin) {
      throw new AppException(
        PublicErrorMessages.FORBIDDEN,
        HttpStatus.FORBIDDEN,
        ErrorCode.FORBIDDEN,
      );
    }

    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.user.update({
        where: { id: user.id },
        data: { status: dto.status },
        select: {
          id: true,
          email: true,
          status: true,
          updatedAt: true,
        },
      });

      if (dto.status === UserStatus.DISABLED) {
        await tx.session.updateMany({
          where: { userId: user.id, status: SessionStatus.ACTIVE },
          data: {
            status: SessionStatus.REVOKED,
            revokedReason: 'ADMIN_DISABLED_USER',
            revokedAt: now,
          },
        });
        await tx.refreshTokenRecord.updateMany({
          where: {
            session: { userId: user.id },
            status: RefreshTokenStatus.ACTIVE,
          },
          data: { status: RefreshTokenStatus.REVOKED, revokedAt: now },
        });
      }

      return res;
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId: adminUserId,
      action: 'ADMIN_USER_STATUS_UPDATED',
      targetType: 'User',
      targetId: user.id,
      ipAddress: meta.ipAddress,
      metadata: { status: dto.status },
    });

    return updated;
  }

  async permanentlyDeleteUser(
    targetUserId: string,
    adminUserId: string,
    meta: { requestId?: string; ipAddress?: string },
  ): Promise<{ deleted: boolean }> {
    if (targetUserId === adminUserId) {
      throw new AppException(
        PublicErrorMessages.FORBIDDEN,
        HttpStatus.FORBIDDEN,
        ErrorCode.FORBIDDEN,
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, isSuperAdmin: true },
    });

    if (!user) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    if (user.isSuperAdmin) {
      throw new AppException(
        PublicErrorMessages.FORBIDDEN,
        HttpStatus.FORBIDDEN,
        ErrorCode.FORBIDDEN,
      );
    }

    // Suppression définitive du compte tout en conservant les historiques métier
    // (cotisations, présences, déclarations rattachées aux ChoirMembership).
    await this.prisma.$transaction(async (tx) => {
      await tx.choirMembership.updateMany({
        where: { userId: user.id },
        data: {
          userId: null,
          memberNameSnapshot: 'Ancien membre (compte supprimé)',
          bio: null,
          status: MembershipStatus.LEFT,
        },
      });

      await tx.user.delete({ where: { id: user.id } });
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId: adminUserId,
      action: 'ADMIN_USER_PERMANENTLY_DELETED',
      targetType: 'User',
      targetId: targetUserId,
      ipAddress: meta.ipAddress,
    });

    return { deleted: true };
  }

  async listChoirs() {
    return this.prisma.choir.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: { memberships: true, songs: true, events: true },
        },
      },
    });
  }

  async updateChoir(
    choirId: string,
    adminUserId: string,
    dto: AdminUpdateChoirDto,
    meta: { requestId?: string; ipAddress?: string },
  ) {
    const existing = await this.prisma.choir.findUnique({
      where: { id: choirId },
      select: { id: true },
    });

    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    const updated = await this.prisma.choir.update({
      where: { id: existing.id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() }
          : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.settings !== undefined
          ? { settings: dto.settings as Prisma.InputJsonValue }
          : {}),
      },
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId: adminUserId,
      choirId,
      action: 'ADMIN_CHOIR_UPDATED',
      targetType: 'Choir',
      targetId: choirId,
      ipAddress: meta.ipAddress,
    });

    return updated;
  }

  async assignChoirPresident(
    choirId: string,
    adminUserId: string,
    dto: AdminAssignPresidentDto,
    meta: { requestId?: string; ipAddress?: string },
  ) {
    const [choir, user] = await Promise.all([
      this.prisma.choir.findUnique({ where: { id: choirId } }),
      this.prisma.user.findUnique({
        where: { id: dto.userId },
        select: { id: true, firstName: true, lastName: true, status: true },
      }),
    ]);

    if (!choir || !user || user.status !== UserStatus.ACTIVE) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    const now = new Date();
    const membership = await this.prisma.choirMembership.upsert({
      where: { userId_choirId: { userId: user.id, choirId: choir.id } },
      update: {
        role: ChoirRole.PRESIDENT,
        status: MembershipStatus.ACTIVE,
        joinedAt: now,
        reviewedById: adminUserId,
        reviewedAt: now,
      },
      create: {
        userId: user.id,
        choirId: choir.id,
        memberNameSnapshot: `${user.firstName} ${user.lastName}`.trim(),
        role: ChoirRole.PRESIDENT,
        status: MembershipStatus.ACTIVE,
        joinedAt: now,
        reviewedById: adminUserId,
        reviewedAt: now,
      },
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId: adminUserId,
      choirId,
      action: 'ADMIN_ASSIGNED_CHOIR_PRESIDENT',
      targetType: 'ChoirMembership',
      targetId: membership.id,
      ipAddress: meta.ipAddress,
      metadata: { targetUserId: user.id },
    });

    return membership;
  }

  async listAuditLogs(query: AdminAuditLogsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.AuditLogWhereInput = {
      ...(query.choirId ? { choirId: query.choirId } : {}),
      ...(query.action
        ? { action: { contains: query.action.trim(), mode: 'insensitive' } }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
