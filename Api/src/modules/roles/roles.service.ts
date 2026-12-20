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
import { UpdateRolePermissionsDto } from './dto/roles.dto';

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

    const dbPermissions = await this.prisma.choirRolePermission.findMany({
      where: { choirId },
      select: {
        role: true,
        permission: true,
        isGranted: true,
      },
    });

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
}
