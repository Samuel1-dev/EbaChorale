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
  AdminListChoirMembershipsQueryDto,
  AdminListMembershipRequestsQueryDto,
  AdminListUsersQueryDto,
  AdminUpdateChoirDto,
  AdminUpdateMembershipDto,
  AdminUpdateUserProfileDto,
  AdminUpdateUserStatusDto,
  AdminUpsertMembershipDto,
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

  private extractSearchTokens(search?: string): string[] {
    if (!search) {
      return [];
    }
    return search
      .trim()
      .split(/\s+/)
      .filter((token) => token.length > 0)
      .slice(0, 6);
  }

  async listUsers(query: AdminListUsersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 15;
    const skip = (page - 1) * limit;
    const tokens = this.extractSearchTokens(query.search);

    const where: Prisma.UserWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(tokens.length > 0
        ? {
            AND: tokens.map((token) => ({
              OR: [
                { firstName: { contains: token, mode: 'insensitive' } },
                { lastName: { contains: token, mode: 'insensitive' } },
                { email: { contains: token, mode: 'insensitive' } },
                { phone: { contains: token, mode: 'insensitive' } },
              ],
            })),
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
          memberships: {
            where: { status: { not: MembershipStatus.LEFT } },
            orderBy: [{ status: 'asc' }, { requestedAt: 'desc' }],
            select: {
              id: true,
              role: true,
              status: true,
              choir: { select: { id: true, code: true, name: true } },
              profile: { select: { id: true, name: true } },
            },
          },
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

  async updateUserProfile(
    targetUserId: string,
    adminUserId: string,
    dto: AdminUpdateUserProfileDto,
    meta: { requestId?: string; ipAddress?: string },
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, firstName: true, lastName: true, emailVerifiedAt: true },
    });

    if (!user) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    if (dto.profilePhotoFileId) {
      const file = await this.prisma.storedFile.findUnique({
        where: { id: dto.profilePhotoFileId },
        select: { id: true },
      });
      if (!file) {
        throw new AppException(
          PublicErrorMessages.INVALID_REQUEST_DATA,
          HttpStatus.BAD_REQUEST,
          ErrorCode.VALIDATION_ERROR,
        );
      }
    }

    const nextFirstName =
      dto.firstName !== undefined ? dto.firstName.trim() : user.firstName;
    const nextLastName =
      dto.lastName !== undefined ? dto.lastName.trim() : user.lastName;
    const fullName = `${nextFirstName} ${nextLastName}`.trim();

    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.user.update({
        where: { id: user.id },
        data: {
          ...(dto.firstName !== undefined ? { firstName: nextFirstName } : {}),
          ...(dto.lastName !== undefined ? { lastName: nextLastName } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
          ...(dto.gender !== undefined ? { gender: dto.gender } : {}),
          ...(dto.profilePhotoFileId !== undefined
            ? { profilePhotoFileId: dto.profilePhotoFileId }
            : {}),
          ...(dto.isEmailVerified !== undefined
            ? {
                isEmailVerified: dto.isEmailVerified,
                emailVerifiedAt: dto.isEmailVerified
                  ? (user.emailVerifiedAt ?? new Date())
                  : null,
              }
            : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          gender: true,
          profilePhotoFileId: true,
          isEmailVerified: true,
          status: true,
          updatedAt: true,
        },
      });

      if (dto.firstName !== undefined || dto.lastName !== undefined) {
        await tx.choirMembership.updateMany({
          where: { userId: user.id },
          data: { memberNameSnapshot: fullName },
        });
      }

      return res;
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId: adminUserId,
      action: 'ADMIN_USER_PROFILE_UPDATED',
      targetType: 'User',
      targetId: user.id,
      ipAddress: meta.ipAddress,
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
        memberships: {
          where: {
            role: ChoirRole.PRESIDENT,
            status: MembershipStatus.ACTIVE,
          },
          take: 1,
          select: {
            id: true,
            memberNameSnapshot: true,
            userId: true,
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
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

    const existingPresident = await this.prisma.choirMembership.findFirst({
      where: {
        choirId: choir.id,
        role: ChoirRole.PRESIDENT,
        status: {
          in: [
            MembershipStatus.ACTIVE,
            MembershipStatus.SUSPENDED,
            MembershipStatus.PENDING,
          ],
        },
        userId: { not: user.id },
      },
      select: { id: true },
    });

    if (existingPresident) {
      throw new AppException(
        PublicErrorMessages.PRESIDENT_ALREADY_EXISTS,
        HttpStatus.CONFLICT,
        ErrorCode.PRESIDENT_ALREADY_EXISTS,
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

  async listMembershipRequests(query: AdminListMembershipRequestsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 15;
    const skip = (page - 1) * limit;
    const tokens = this.extractSearchTokens(query.search);

    const where: Prisma.ChoirMembershipWhereInput = {
      status: query.status ?? MembershipStatus.PENDING,
      ...(query.choirId ? { choirId: query.choirId } : {}),
      ...(tokens.length > 0
        ? {
            AND: tokens.map((token) => ({
              OR: [
                {
                  memberNameSnapshot: {
                    contains: token,
                    mode: 'insensitive',
                  },
                },
                {
                  user: {
                    is: {
                      email: { contains: token, mode: 'insensitive' },
                    },
                  },
                },
                {
                  user: {
                    is: {
                      firstName: { contains: token, mode: 'insensitive' },
                    },
                  },
                },
                {
                  user: {
                    is: {
                      lastName: { contains: token, mode: 'insensitive' },
                    },
                  },
                },
              ],
            })),
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.choirMembership.findMany({
        where,
        skip,
        take: limit,
        orderBy: { requestedAt: 'desc' },
        include: {
          choir: {
            select: { id: true, code: true, name: true },
          },
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              phone: true,
              gender: true,
              profilePhotoFileId: true,
              status: true,
            },
          },
          profile: {
            select: { id: true, code: true, name: true },
          },
        },
      }),
      this.prisma.choirMembership.count({ where }),
    ]);

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }

  async listChoirMemberships(
    choirId: string,
    query?: AdminListChoirMembershipsQueryDto,
  ) {
    const choir = await this.prisma.choir.findUnique({
      where: { id: choirId },
      select: { id: true },
    });
    if (!choir) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    const page = query?.page ?? 1;
    const limit = query?.limit ?? 15;
    const skip = (page - 1) * limit;
    const where: Prisma.ChoirMembershipWhereInput = {
      choirId,
      ...(query?.status ? { status: query.status } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.choirMembership.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ status: 'asc' }, { role: 'asc' }, { memberNameSnapshot: 'asc' }],
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              phone: true,
              gender: true,
              status: true,
            },
          },
          profile: {
            select: { id: true, code: true, name: true, baseRole: true },
          },
          permissionOverrides: {
            select: { permission: true, isGranted: true },
          },
        },
      }),
      this.prisma.choirMembership.count({ where }),
    ]);

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }

  async upsertChoirMembership(
    choirId: string,
    adminUserId: string,
    dto: AdminUpsertMembershipDto,
    meta: { requestId?: string; ipAddress?: string },
  ) {
    const [choir, user] = await Promise.all([
      this.prisma.choir.findUnique({ where: { id: choirId } }),
      this.prisma.user.findUnique({
        where: { id: dto.userId },
        select: { id: true, firstName: true, lastName: true },
      }),
    ]);

    if (!choir || !user) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    let resolvedRole = dto.role ?? ChoirRole.MEMBER;
    let resolvedProfileId: string | null = dto.profileId ?? null;

    if (dto.profileId) {
      const profile = await this.prisma.choirProfile.findFirst({
        where: {
          id: dto.profileId,
          isActive: true,
          OR: [{ choirId: null }, { choirId }],
        },
        select: { id: true, baseRole: true },
      });
      if (!profile) {
        throw new AppException(
          PublicErrorMessages.NOT_FOUND,
          HttpStatus.NOT_FOUND,
          ErrorCode.RESOURCE_NOT_FOUND,
        );
      }
      resolvedProfileId = profile.id;
      resolvedRole = dto.role ?? profile.baseRole;
    }

    const now = new Date();
    const nextStatus = dto.status ?? MembershipStatus.ACTIVE;

    if (
      resolvedRole === ChoirRole.PRESIDENT &&
      nextStatus !== MembershipStatus.REJECTED &&
      nextStatus !== MembershipStatus.LEFT
    ) {
      const existingPresident = await this.prisma.choirMembership.findFirst({
        where: {
          choirId: choir.id,
          role: ChoirRole.PRESIDENT,
          status: { in: [MembershipStatus.ACTIVE, MembershipStatus.SUSPENDED, MembershipStatus.PENDING] },
          userId: { not: user.id },
        },
        select: { id: true },
      });
      if (existingPresident) {
        throw new AppException(
          PublicErrorMessages.PRESIDENT_ALREADY_EXISTS,
          HttpStatus.CONFLICT,
          ErrorCode.PRESIDENT_ALREADY_EXISTS,
        );
      }
    }

    const membership = await this.prisma.choirMembership.upsert({
      where: { userId_choirId: { userId: user.id, choirId: choir.id } },
      update: {
        role: resolvedRole,
        profileId: resolvedProfileId,
        status: nextStatus,
        ...(dto.voicePart !== undefined
          ? { voicePart: dto.voicePart.trim() }
          : {}),
        ...(dto.bio !== undefined ? { bio: dto.bio.trim() } : {}),
        ...(nextStatus === MembershipStatus.ACTIVE ? { joinedAt: now } : {}),
        reviewedById: adminUserId,
        reviewedAt: now,
      },
      create: {
        userId: user.id,
        choirId: choir.id,
        memberNameSnapshot: `${user.firstName} ${user.lastName}`.trim(),
        role: resolvedRole,
        profileId: resolvedProfileId,
        status: nextStatus,
        voicePart: dto.voicePart?.trim() ?? null,
        bio: dto.bio?.trim() ?? null,
        joinedAt: nextStatus === MembershipStatus.ACTIVE ? now : null,
        reviewedById: adminUserId,
        reviewedAt: now,
      },
      include: {
        profile: {
          select: { id: true, code: true, name: true, baseRole: true },
        },
      },
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId: adminUserId,
      choirId,
      action: 'ADMIN_CHOIR_MEMBERSHIP_UPSERTED',
      targetType: 'ChoirMembership',
      targetId: membership.id,
      ipAddress: meta.ipAddress,
      metadata: {
        targetUserId: user.id,
        role: membership.role,
        profileId: membership.profileId,
        status: membership.status,
      },
    });

    return membership;
  }

  async updateChoirMembership(
    choirId: string,
    membershipId: string,
    adminUserId: string,
    dto: AdminUpdateMembershipDto,
    meta: { requestId?: string; ipAddress?: string },
  ) {
    const existing = await this.prisma.choirMembership.findFirst({
      where: { id: membershipId, choirId },
    });

    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    let nextRole = dto.role ?? existing.role;
    let nextProfileId =
      dto.profileId === undefined ? existing.profileId : dto.profileId;
    const nextStatus = dto.status ?? existing.status;

    if (dto.profileId) {
      const profile = await this.prisma.choirProfile.findFirst({
        where: {
          id: dto.profileId,
          isActive: true,
          OR: [{ choirId: null }, { choirId }],
        },
        select: { id: true, baseRole: true },
      });
      if (!profile) {
        throw new AppException(
          PublicErrorMessages.NOT_FOUND,
          HttpStatus.NOT_FOUND,
          ErrorCode.RESOURCE_NOT_FOUND,
        );
      }
      nextProfileId = profile.id;
      nextRole = dto.role ?? profile.baseRole;
    }

    if (
      nextRole === ChoirRole.PRESIDENT &&
      nextStatus !== MembershipStatus.REJECTED &&
      nextStatus !== MembershipStatus.LEFT
    ) {
      const existingPresident = await this.prisma.choirMembership.findFirst({
        where: {
          choirId,
          role: ChoirRole.PRESIDENT,
          status: { in: [MembershipStatus.ACTIVE, MembershipStatus.SUSPENDED, MembershipStatus.PENDING] },
          id: { not: existing.id },
        },
        select: { id: true },
      });
      if (existingPresident) {
        throw new AppException(
          PublicErrorMessages.PRESIDENT_ALREADY_EXISTS,
          HttpStatus.CONFLICT,
          ErrorCode.PRESIDENT_ALREADY_EXISTS,
        );
      }
    }

    const updated = await this.prisma.choirMembership.update({
      where: { id: existing.id },
      data: {
        role: nextRole,
        profileId: nextProfileId,
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.voicePart !== undefined
          ? { voicePart: dto.voicePart.trim() }
          : {}),
        ...(dto.bio !== undefined ? { bio: dto.bio.trim() } : {}),
        reviewedById: adminUserId,
        reviewedAt: new Date(),
      },
      include: {
        profile: {
          select: { id: true, code: true, name: true, baseRole: true },
        },
      },
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId: adminUserId,
      choirId,
      action: 'ADMIN_CHOIR_MEMBERSHIP_UPDATED',
      targetType: 'ChoirMembership',
      targetId: updated.id,
      ipAddress: meta.ipAddress,
      metadata: {
        role: updated.role,
        profileId: updated.profileId,
        status: updated.status,
      },
    });

    return updated;
  }

  async removeChoirMembership(
    choirId: string,
    membershipId: string,
    adminUserId: string,
    meta: { requestId?: string; ipAddress?: string },
  ): Promise<{ removed: boolean }> {
    const existing = await this.prisma.choirMembership.findFirst({
      where: { id: membershipId, choirId },
      select: { id: true, status: true, userId: true, role: true },
    });

    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    if (existing.status === MembershipStatus.LEFT) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.BUSINESS_RULE_VIOLATION,
      );
    }

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.membershipPermissionOverride.deleteMany({
        where: { membershipId: existing.id },
      });

      await tx.choirMembership.update({
        where: { id: existing.id },
        data: {
          status: MembershipStatus.LEFT,
          role: ChoirRole.MEMBER,
          profileId: null,
          reviewedById: adminUserId,
          reviewedAt: now,
        },
      });
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId: adminUserId,
      choirId,
      action: 'ADMIN_CHOIR_MEMBER_REMOVED',
      targetType: 'ChoirMembership',
      targetId: existing.id,
      ipAddress: meta.ipAddress,
      metadata: {
        removedUserId: existing.userId,
        previousRole: existing.role,
      },
    });

    return { removed: true };
  }

  async listAuditLogs(query: AdminAuditLogsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 15;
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
        include: {
          choir: { select: { id: true, code: true, name: true } },
        },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
