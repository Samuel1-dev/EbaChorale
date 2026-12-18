import { HttpStatus, Injectable } from '@nestjs/common';
import { ChoirRole, MembershipStatus, Prisma } from '@prisma/client';
import { ErrorCode, PublicErrorMessages } from '../../common/constants/error-codes';
import { buildPaginationMeta } from '../../common/dto/pagination-query.dto';
import { AppException } from '../../common/exceptions/app.exception';
import { AuditLogService } from '../../common/services/audit-log.service';
import { PrismaService } from '../../database/prisma.service';
import {
  ApproveMembershipDto,
  AssignMembershipRoleDto,
  ListMembershipsQueryDto,
  RejectMembershipDto,
  RequestMembershipDto,
  UpdateMembershipStatusDto,
} from './dto/memberships.dto';

@Injectable()
export class MembershipsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  async listMyMemberships(userId: string) {
    return this.prisma.choirMembership.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        choirId: true,
        role: true,
        status: true,
        voicePart: true,
        bio: true,
        joinedAt: true,
        requestedAt: true,
        rejectionReason: true,
        choir: {
          select: {
            id: true,
            code: true,
            name: true,
            photoFileId: true,
            isActive: true,
          },
        },
      },
    });
  }

  async requestMembership(
    choirId: string,
    userId: string,
    dto: RequestMembershipDto,
    meta: { requestId?: string; ipAddress?: string },
  ) {
    const [choir, user, existing] = await Promise.all([
      this.prisma.choir.findUnique({
        where: { id: choirId },
        select: { id: true, isActive: true },
      }),
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, firstName: true, lastName: true },
      }),
      this.prisma.choirMembership.findUnique({
        where: { userId_choirId: { userId, choirId } },
      }),
    ]);

    if (!choir || !choir.isActive || !user) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    if (existing) {
      if (
        existing.status === MembershipStatus.ACTIVE ||
        existing.status === MembershipStatus.PENDING ||
        existing.status === MembershipStatus.SUSPENDED
      ) {
        throw new AppException(
          PublicErrorMessages.CONFLICT,
          HttpStatus.CONFLICT,
          ErrorCode.CONFLICT,
        );
      }

      const reRequested = await this.prisma.choirMembership.update({
        where: { id: existing.id },
        data: {
          status: MembershipStatus.PENDING,
          role: ChoirRole.MEMBER,
          voicePart: dto.voicePart?.trim() ?? existing.voicePart,
          bio: dto.bio?.trim() ?? existing.bio,
          requestedAt: new Date(),
          reviewedById: null,
          reviewedAt: null,
          rejectionReason: null,
        },
      });

      return reRequested;
    }

    const membership = await this.prisma.choirMembership.create({
      data: {
        userId,
        choirId,
        memberNameSnapshot: `${user.firstName} ${user.lastName}`.trim(),
        role: ChoirRole.MEMBER,
        status: MembershipStatus.PENDING,
        voicePart: dto.voicePart?.trim() ?? null,
        bio: dto.bio?.trim() ?? null,
        requestedAt: new Date(),
      },
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId: userId,
      choirId,
      action: 'MEMBERSHIP_REQUESTED',
      targetType: 'ChoirMembership',
      targetId: membership.id,
      ipAddress: meta.ipAddress,
    });

    return membership;
  }

  async listChoirMembershipRequests(
    choirId: string,
    query: ListMembershipsQueryDto,
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.ChoirMembershipWhereInput = {
      choirId,
      status: query.status ?? MembershipStatus.PENDING,
      ...(query.search
        ? {
            memberNameSnapshot: {
              contains: query.search.trim(),
              mode: 'insensitive',
            },
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.choirMembership.findMany({
        where,
        skip,
        take: limit,
        orderBy: { requestedAt: 'desc' },
        select: {
          id: true,
          userId: true,
          choirId: true,
          memberNameSnapshot: true,
          role: true,
          status: true,
          voicePart: true,
          bio: true,
          requestedAt: true,
          joinedAt: true,
          reviewedAt: true,
          rejectionReason: true,
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              phone: true,
              gender: true,
              profilePhotoFileId: true,
            },
          },
        },
      }),
      this.prisma.choirMembership.count({ where }),
    ]);

    return {
      items,
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  async approveMembership(
    choirId: string,
    membershipId: string,
    actorUserId: string,
    dto: ApproveMembershipDto,
    meta: { requestId?: string; ipAddress?: string },
  ) {
    const membership = await this.findChoirMembershipOrThrow(
      choirId,
      membershipId,
    );

    if (membership.status !== MembershipStatus.PENDING) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.BUSINESS_RULE_VIOLATION,
      );
    }

    const now = new Date();
    const updated = await this.prisma.choirMembership.update({
      where: { id: membership.id },
      data: {
        status: MembershipStatus.ACTIVE,
        role: dto.role ?? ChoirRole.MEMBER,
        joinedAt: membership.joinedAt ?? now,
        reviewedById: actorUserId,
        reviewedAt: now,
        rejectionReason: null,
      },
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId,
      choirId,
      action: 'MEMBERSHIP_APPROVED',
      targetType: 'ChoirMembership',
      targetId: membership.id,
      ipAddress: meta.ipAddress,
      metadata: { role: updated.role },
    });

    return updated;
  }

  async rejectMembership(
    choirId: string,
    membershipId: string,
    actorUserId: string,
    dto: RejectMembershipDto,
    meta: { requestId?: string; ipAddress?: string },
  ) {
    const membership = await this.findChoirMembershipOrThrow(
      choirId,
      membershipId,
    );

    if (membership.status !== MembershipStatus.PENDING) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.BUSINESS_RULE_VIOLATION,
      );
    }

    const updated = await this.prisma.choirMembership.update({
      where: { id: membership.id },
      data: {
        status: MembershipStatus.REJECTED,
        reviewedById: actorUserId,
        reviewedAt: new Date(),
        rejectionReason: dto.reason?.trim() ?? null,
      },
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId,
      choirId,
      action: 'MEMBERSHIP_REJECTED',
      targetType: 'ChoirMembership',
      targetId: membership.id,
      ipAddress: meta.ipAddress,
    });

    return updated;
  }

  async updateMembershipStatus(
    choirId: string,
    membershipId: string,
    actorUserId: string,
    isSuperAdmin: boolean,
    dto: UpdateMembershipStatusDto,
    meta: { requestId?: string; ipAddress?: string },
  ) {
    const membership = await this.findChoirMembershipOrThrow(
      choirId,
      membershipId,
    );

    if (membership.userId === actorUserId && !isSuperAdmin) {
      throw new AppException(
        PublicErrorMessages.FORBIDDEN,
        HttpStatus.FORBIDDEN,
        ErrorCode.FORBIDDEN,
      );
    }

    if (
      membership.status === MembershipStatus.PENDING ||
      membership.status === MembershipStatus.REJECTED ||
      membership.status === MembershipStatus.LEFT
    ) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.BUSINESS_RULE_VIOLATION,
      );
    }

    const updated = await this.prisma.choirMembership.update({
      where: { id: membership.id },
      data: {
        status: dto.status,
        reviewedById: actorUserId,
        reviewedAt: new Date(),
      },
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId,
      choirId,
      action: 'MEMBERSHIP_STATUS_UPDATED',
      targetType: 'ChoirMembership',
      targetId: membership.id,
      ipAddress: meta.ipAddress,
      metadata: { status: dto.status },
    });

    return updated;
  }

  async assignRole(
    choirId: string,
    membershipId: string,
    actorUserId: string,
    isSuperAdmin: boolean,
    dto: AssignMembershipRoleDto,
    meta: { requestId?: string; ipAddress?: string },
  ) {
    const membership = await this.findChoirMembershipOrThrow(
      choirId,
      membershipId,
    );

    // Un utilisateur ne doit jamais pouvoir s'attribuer un profil ou modifier ses propres permissions
    if (membership.userId === actorUserId && !isSuperAdmin) {
      throw new AppException(
        PublicErrorMessages.FORBIDDEN,
        HttpStatus.FORBIDDEN,
        ErrorCode.FORBIDDEN,
      );
    }

    if (membership.status !== MembershipStatus.ACTIVE) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.BUSINESS_RULE_VIOLATION,
      );
    }

    const updated = await this.prisma.choirMembership.update({
      where: { id: membership.id },
      data: {
        role: dto.role,
        reviewedById: actorUserId,
        reviewedAt: new Date(),
      },
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId,
      choirId,
      action: 'MEMBERSHIP_ROLE_ASSIGNED',
      targetType: 'ChoirMembership',
      targetId: membership.id,
      ipAddress: meta.ipAddress,
      metadata: { previousRole: membership.role, newRole: dto.role },
    });

    return updated;
  }

  async leaveChoir(
    choirId: string,
    userId: string,
    meta: { requestId?: string; ipAddress?: string },
  ): Promise<{ left: boolean }> {
    const membership = await this.prisma.choirMembership.findUnique({
      where: { userId_choirId: { userId, choirId } },
    });

    if (!membership || membership.status !== MembershipStatus.ACTIVE) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    if (membership.role === ChoirRole.PRESIDENT) {
      const otherPresidents = await this.prisma.choirMembership.count({
        where: {
          choirId,
          role: ChoirRole.PRESIDENT,
          status: MembershipStatus.ACTIVE,
          id: { not: membership.id },
        },
      });
      if (otherPresidents === 0) {
        throw new AppException(
          PublicErrorMessages.INVALID_REQUEST_DATA,
          HttpStatus.BAD_REQUEST,
          ErrorCode.BUSINESS_RULE_VIOLATION,
        );
      }
    }

    await this.prisma.choirMembership.update({
      where: { id: membership.id },
      data: { status: MembershipStatus.LEFT },
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId: userId,
      choirId,
      action: 'MEMBERSHIP_LEFT',
      targetType: 'ChoirMembership',
      targetId: membership.id,
      ipAddress: meta.ipAddress,
    });

    return { left: true };
  }

  private async findChoirMembershipOrThrow(
    choirId: string,
    membershipId: string,
  ) {
    const membership = await this.prisma.choirMembership.findFirst({
      where: { id: membershipId, choirId },
    });

    if (!membership) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    return membership;
  }
}
