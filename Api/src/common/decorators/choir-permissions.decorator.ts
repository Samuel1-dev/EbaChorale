import { SetMetadata } from '@nestjs/common';
import { ChoirRole } from '@prisma/client';
import { ChoirPermissionType } from '../constants/permissions';

export const CHOIR_PERMISSIONS_KEY = 'choirPermissions';
export const CHOIR_ROLES_KEY = 'choirRoles';
export const CHOIR_PARAM_KEY = 'choirParamKey';
export const SUPER_ADMIN_ONLY_KEY = 'superAdminOnly';

export const RequireChoirPermissions = (...permissions: ChoirPermissionType[]) =>
  SetMetadata(CHOIR_PERMISSIONS_KEY, permissions);

export const RequireChoirRoles = (...roles: ChoirRole[]) =>
  SetMetadata(CHOIR_ROLES_KEY, roles);

export const ChoirParam = (paramName = 'choirId') =>
  SetMetadata(CHOIR_PARAM_KEY, paramName);

export const SuperAdminOnly = () => SetMetadata(SUPER_ADMIN_ONLY_KEY, true);
