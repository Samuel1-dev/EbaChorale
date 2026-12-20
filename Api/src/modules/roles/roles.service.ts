import { HttpStatus, Injectable } from '@nestjs/common';
import { ChoirRole } from '@prisma/client';
import { ErrorCode, PublicErrorMessages } from '../../common/constants/error-codes';
import {
  ALL_CHOIR_PERMISSIONS,
  ChoirPermission,
  DEFAULT_ROLE_PERMISSIONS,
} from '../../common/constants/permissions';
import { AppException } from '../../common/exceptions/app.exception';
import { AuditLogService } from '../../common/services/audit-log.service';
import { PrismaService } from '../../database/prisma.service';
import {
  CreateChoirProfileDto,
  UpdateChoirProfileDto,
  UpdateRolePermissionsDto,
} from './dto/roles.dto';

const PRESIDENT_PROTECTED_PERMISSIONS: string[] = [
  ChoirPermission.CHOIR_READ,
  ChoirPermission.CHOIR_UPDATE,
  ChoirPermission.CHOIR_PHOTO_UPDATE,
  ChoirPermission.MEMBERSHIP_MANAGE,
  ChoirPermission.ROLE_ASSIGN,
];

@Injectable()
export class RolesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  async listChoirRoles(choirId: string) {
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

    const [dbPermissions, profiles] = await Promise.all([
      this.prisma.choirRolePermission.findMany({
        where: { choirId },
        select: {
          role: true,
          permission: true,
          isGranted: true,
        },
      }),
      this.prisma.choirProfile.findMany({
        where: {
          OR: [{ choirId: null }, { choirId }],
        },
        orderBy: [{ choirId: 'asc' }, { name: 'asc' }],
        include: {
          choir: { select: { id: true, code: true, name: true } },
          permissions: {
            where: { isGranted: true },
            select: { permission: true },
          },
          _count: { select: { memberships: true } },
        },
      }),
    ]);

    const grouped = new Map<ChoirRole, string[]>();
    for (const role of Object.values(ChoirRole)) {
      const roleRows = dbPermissions.filter((r) => r.role === role);
      if (roleRows.length > 0) {
        grouped.set(
          role,
          roleRows.filter((r) => r.isGranted).map((r) => r.permission),
        );
      } else {
        grouped.set(role, [...(DEFAULT_ROLE_PERMISSIONS[role] ?? [])]);
      }
    }

    return {
      standardRoles: Object.values(ChoirRole).map((role) => ({
        role,
        permissions: grouped.get(role) ?? [],
      })),
      customProfiles: profiles.map((p) => ({
        id: p.id,
        choirId: p.choirId,
        choir: p.choir,
        isGlobal: p.choirId === null,
        code: p.code,
        name: p.name,
        description: p.description,
        baseRole: p.baseRole,
        isActive: p.isActive,
        membersCount: p._count.memberships,
        permissions: p.permissions.map((perm) => perm.permission),
      })),
      availablePermissions: ALL_CHOIR_PERMISSIONS,
    };
  }

  async updateRolePermissions(
    choirId: string,
    role: ChoirRole,
    actorUserId: string,
    dto: UpdateRolePermissionsDto,
    meta: { requestId?: string; ipAddress?: string },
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

    const grantedSet = new Set(dto.permissions);

    if (role === ChoirRole.PRESIDENT) {
      const hasAllProtected = PRESIDENT_PROTECTED_PERMISSIONS.every((p) =>
        grantedSet.has(p),
      );
      if (!hasAllProtected) {
        throw new AppException(
          PublicErrorMessages.INVALID_REQUEST_DATA,
          HttpStatus.BAD_REQUEST,
          ErrorCode.BUSINESS_RULE_VIOLATION,
        );
      }
    }

    await this.prisma.$transaction(async (tx) => {
      for (const permission of ALL_CHOIR_PERMISSIONS) {
        await tx.choirRolePermission.upsert({
          where: {
            choirId_role_permission: {
              choirId,
              role,
              permission,
            },
          },
          update: {
            isGranted: grantedSet.has(permission),
          },
          create: {
            choirId,
            role,
            permission,
            isGranted: grantedSet.has(permission),
          },
        });
      }
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId,
      choirId,
      action: 'CHOIR_ROLE_PERMISSIONS_UPDATED',
      targetType: 'ChoirRolePermission',
      targetId: role,
      ipAddress: meta.ipAddress,
      metadata: { role, permissionsCount: grantedSet.size },
    });

    return {
      role,
      permissions: ALL_CHOIR_PERMISSIONS.filter((p) => grantedSet.has(p)),
    };
  }

  async listProfiles(choirId?: string) {
    const profiles = await this.prisma.choirProfile.findMany({
      where: choirId
        ? { OR: [{ choirId: null }, { choirId }] }
        : undefined,
      orderBy: [{ choirId: 'asc' }, { name: 'asc' }],
      include: {
        choir: { select: { id: true, code: true, name: true } },
        permissions: {
          where: { isGranted: true },
          select: { permission: true },
        },
        _count: { select: { memberships: true } },
      },
    });

    return profiles.map((p) => ({
      id: p.id,
      choirId: p.choirId,
      choir: p.choir,
      isGlobal: p.choirId === null,
      code: p.code,
      name: p.name,
      description: p.description,
      baseRole: p.baseRole,
      isActive: p.isActive,
      membersCount: p._count.memberships,
      permissions: p.permissions.map((perm) => perm.permission),
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }));
  }

  private buildProfileCodeFromName(name: string): string {
    const normalized = name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    const prefixed = /^[A-Z]/.test(normalized)
      ? normalized
      : `ROLE_${normalized || 'PROFIL'}`;
    return prefixed.slice(0, 52).padEnd(2, 'X');
  }

  private async resolveUniqueProfileCode(
    choirId: string | null,
    name: string,
    explicitCode?: string,
  ): Promise<string> {
    const cleaned = explicitCode?.trim().toUpperCase();
    if (cleaned) {
      const existing = await this.prisma.choirProfile.findFirst({
        where: { choirId, code: cleaned },
        select: { id: true },
      });
      if (existing) {
        throw new AppException(
          PublicErrorMessages.CONFLICT,
          HttpStatus.CONFLICT,
          ErrorCode.CONFLICT,
        );
      }
      return cleaned;
    }

    const baseCode = this.buildProfileCodeFromName(name);
    for (let index = 1; index <= 50; index += 1) {
      const candidate =
        index === 1 ? baseCode : `${baseCode.slice(0, 54)}_${index}`;
      const existing = await this.prisma.choirProfile.findFirst({
        where: { choirId, code: candidate },
        select: { id: true },
      });
      if (!existing) {
        return candidate;
      }
    }

    return `${baseCode.slice(0, 44)}_${Date.now().toString().slice(-6)}`;
  }

  async createProfile(
    actorUserId: string,
    dto: CreateChoirProfileDto,
    meta: { requestId?: string; ipAddress?: string },
  ) {
    if (dto.baseRole === ChoirRole.PRESIDENT) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.BUSINESS_RULE_VIOLATION,
      );
    }

    const targetChoirId = dto.choirId ?? null;
    if (targetChoirId) {
      const choir = await this.prisma.choir.findUnique({
        where: { id: targetChoirId },
        select: { id: true },
      });
      if (!choir) {
        throw new AppException(
          PublicErrorMessages.NOT_FOUND,
          HttpStatus.NOT_FOUND,
          ErrorCode.RESOURCE_NOT_FOUND,
        );
      }
    }

    const code = await this.resolveUniqueProfileCode(
      targetChoirId,
      dto.name,
      dto.code,
    );

    const grantedSet = new Set(dto.permissions);

    const created = await this.prisma.$transaction(async (tx) => {
      const profile = await tx.choirProfile.create({
        data: {
          choirId: targetChoirId,
          code,
          name: dto.name.trim(),
          description: dto.description?.trim() ?? null,
          baseRole: dto.baseRole ?? ChoirRole.MEMBER,
          isActive: true,
          createdById: actorUserId,
        },
      });

      if (grantedSet.size > 0) {
        await tx.choirProfilePermission.createMany({
          data: Array.from(grantedSet).map((permission) => ({
            profileId: profile.id,
            permission,
            isGranted: true,
          })),
        });
      }

      return tx.choirProfile.findUniqueOrThrow({
        where: { id: profile.id },
        include: {
          permissions: {
            where: { isGranted: true },
            select: { permission: true },
          },
        },
      });
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId,
      choirId: targetChoirId,
      action: 'CHOIR_PROFILE_CREATED',
      targetType: 'ChoirProfile',
      targetId: created.id,
      ipAddress: meta.ipAddress,
      metadata: { code: created.code, baseRole: created.baseRole },
    });

    return {
      id: created.id,
      choirId: created.choirId,
      isGlobal: created.choirId === null,
      code: created.code,
      name: created.name,
      description: created.description,
      baseRole: created.baseRole,
      isActive: created.isActive,
      permissions: created.permissions.map((p) => p.permission),
    };
  }

  async updateProfile(
    profileId: string,
    actorUserId: string,
    dto: UpdateChoirProfileDto,
    meta: { requestId?: string; ipAddress?: string },
    restrictedChoirId?: string,
  ) {
    const existing = await this.prisma.choirProfile.findUnique({
      where: { id: profileId },
    });

    if (
      !existing ||
      (restrictedChoirId !== undefined && existing.choirId !== restrictedChoirId)
    ) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    if (dto.baseRole === ChoirRole.PRESIDENT) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.BUSINESS_RULE_VIOLATION,
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.choirProfile.update({
        where: { id: existing.id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description.trim() }
            : {}),
          ...(dto.baseRole !== undefined ? { baseRole: dto.baseRole } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });

      if (dto.baseRole !== undefined && dto.baseRole !== existing.baseRole) {
        await tx.choirMembership.updateMany({
          where: { profileId: existing.id },
          data: { role: dto.baseRole },
        });
      }

      if (dto.permissions !== undefined) {
        const grantedSet = new Set(dto.permissions);
        await tx.choirProfilePermission.deleteMany({
          where: { profileId: existing.id },
        });

        if (grantedSet.size > 0) {
          await tx.choirProfilePermission.createMany({
            data: Array.from(grantedSet).map((permission) => ({
              profileId: existing.id,
              permission,
              isGranted: true,
            })),
          });
        }
      }

      return tx.choirProfile.findUniqueOrThrow({
        where: { id: existing.id },
        include: {
          permissions: {
            where: { isGranted: true },
            select: { permission: true },
          },
        },
      });
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId,
      choirId: existing.choirId,
      action: 'CHOIR_PROFILE_UPDATED',
      targetType: 'ChoirProfile',
      targetId: existing.id,
      ipAddress: meta.ipAddress,
    });

    return {
      id: updated.id,
      choirId: updated.choirId,
      isGlobal: updated.choirId === null,
      code: updated.code,
      name: updated.name,
      description: updated.description,
      baseRole: updated.baseRole,
      isActive: updated.isActive,
      permissions: updated.permissions.map((p) => p.permission),
    };
  }

  async deleteProfile(
    profileId: string,
    actorUserId: string,
    meta: { requestId?: string; ipAddress?: string },
    restrictedChoirId?: string,
  ): Promise<{ deleted: boolean }> {
    const existing = await this.prisma.choirProfile.findUnique({
      where: { id: profileId },
      select: { id: true, choirId: true },
    });

    if (
      !existing ||
      (restrictedChoirId !== undefined && existing.choirId !== restrictedChoirId)
    ) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    await this.prisma.choirProfile.delete({ where: { id: existing.id } });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId,
      choirId: existing.choirId,
      action: 'CHOIR_PROFILE_DELETED',
      targetType: 'ChoirProfile',
      targetId: existing.id,
      ipAddress: meta.ipAddress,
    });

    return { deleted: true };
  }
}
