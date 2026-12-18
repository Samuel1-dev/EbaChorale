import {
  CanActivate,
  ExecutionContext,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ChoirRole, MembershipStatus } from '@prisma/client';
import { isUUID } from 'class-validator';
import { ErrorCode, PublicErrorMessages } from '../constants/error-codes';
import {
  ALL_CHOIR_PERMISSIONS,
  ChoirPermissionType,
  DEFAULT_ROLE_PERMISSIONS,
} from '../constants/permissions';
import {
  CHOIR_PARAM_KEY,
  CHOIR_PERMISSIONS_KEY,
  CHOIR_ROLES_KEY,
} from '../decorators/choir-permissions.decorator';
import { AppException } from '../exceptions/app.exception';
import {
  AuthenticatedUser,
  ChoirContext,
} from '../interfaces/authenticated-user.interface';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class ChoirMembershipGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{
      user?: AuthenticatedUser;
      params?: Record<string, string>;
      choirContext?: ChoirContext;
    }>();

    const user = request.user;
    if (!user) {
      throw new AppException(
        PublicErrorMessages.SESSION_INVALID,
        HttpStatus.UNAUTHORIZED,
        ErrorCode.SESSION_INVALID,
      );
    }

    const paramKey =
      this.reflector.getAllAndOverride<string>(CHOIR_PARAM_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? 'choirId';

    const choirId = request.params?.[paramKey];
    if (!choirId || !isUUID(choirId)) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_ERROR,
      );
    }

    const choir = await this.prisma.choir.findUnique({
      where: { id: choirId },
      select: { id: true, isActive: true },
    });

    if (!choir) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    if (user.isSuperAdmin) {
      request.choirContext = {
        choirId: choir.id,
        membership: null,
        role: null,
        permissions: [...ALL_CHOIR_PERMISSIONS],
        isSuperAdminBypass: true,
      };
      return true;
    }

    if (!choir.isActive) {
      throw new AppException(
        PublicErrorMessages.FORBIDDEN,
        HttpStatus.FORBIDDEN,
        ErrorCode.FORBIDDEN,
      );
    }

    const membership = await this.prisma.choirMembership.findUnique({
      where: {
        userId_choirId: {
          userId: user.userId,
          choirId: choir.id,
        },
      },
    });

    if (!membership || membership.status !== MembershipStatus.ACTIVE) {
      throw new AppException(
        PublicErrorMessages.FORBIDDEN,
        HttpStatus.FORBIDDEN,
        ErrorCode.CHOIR_MEMBERSHIP_REQUIRED,
      );
    }

    const requiredRoles = this.reflector.getAllAndOverride<ChoirRole[]>(
      CHOIR_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (requiredRoles && requiredRoles.length > 0) {
      if (!requiredRoles.includes(membership.role)) {
        throw new AppException(
          PublicErrorMessages.FORBIDDEN,
          HttpStatus.FORBIDDEN,
          ErrorCode.CHOIR_PERMISSION_DENIED,
        );
      }
    }

    let effectivePermissions: string[];
    const membershipWithProfile = membership as typeof membership & {
      profileId?: string | null;
    };

    if (membershipWithProfile.profileId) {
      const profilePermissions =
        (await this.prisma.choirProfilePermission?.findMany({
          where: {
            profileId: membershipWithProfile.profileId,
          },
          select: {
            permission: true,
            isGranted: true,
          },
        })) ?? [];

      if (profilePermissions.length > 0) {
        effectivePermissions = profilePermissions
          .filter((p) => p.isGranted)
          .map((p) => p.permission);
      } else {
        effectivePermissions = [
          ...(DEFAULT_ROLE_PERMISSIONS[membership.role] ?? []),
        ];
      }
    } else {
      const dbPermissions = await this.prisma.choirRolePermission.findMany({
        where: {
          choirId: choir.id,
          role: membership.role,
        },
        select: {
          permission: true,
          isGranted: true,
        },
      });

      if (dbPermissions.length > 0) {
        effectivePermissions = dbPermissions
          .filter((p) => p.isGranted)
          .map((p) => p.permission);
      } else {
        effectivePermissions = [
          ...(DEFAULT_ROLE_PERMISSIONS[membership.role] ?? []),
        ];
      }
    }

    const memberOverrides =
      (await this.prisma.membershipPermissionOverride?.findMany({
        where: {
          choirId: choir.id,
          membershipId: membership.id,
        },
        select: {
          permission: true,
          isGranted: true,
        },
      })) ?? [];

    const grantedSet = new Set(effectivePermissions);
    for (const override of memberOverrides) {
      if (override.isGranted) {
        grantedSet.add(override.permission);
      } else {
        grantedSet.delete(override.permission);
      }
    }
    effectivePermissions = Array.from(grantedSet);

    const requiredPermissions = this.reflector.getAllAndOverride<
      ChoirPermissionType[]
    >(CHOIR_PERMISSIONS_KEY, [context.getHandler(), context.getClass()]);

    if (requiredPermissions && requiredPermissions.length > 0) {
      const hasAll = requiredPermissions.every((perm) => grantedSet.has(perm));
      if (!hasAll) {
        throw new AppException(
          PublicErrorMessages.FORBIDDEN,
          HttpStatus.FORBIDDEN,
          ErrorCode.CHOIR_PERMISSION_DENIED,
        );
      }
    }

    request.choirContext = {
      choirId: choir.id,
      membership,
      role: membership.role,
      permissions: effectivePermissions,
      isSuperAdminBypass: false,
    };

    return true;
  }
}
