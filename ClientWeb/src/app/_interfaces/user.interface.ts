import { ChoirCode, ChoirRole, Gender, MembershipStatus, UserStatus } from './auth.interface';

export interface AdminUserMembershipSummary {
  id: string;
  role: ChoirRole;
  status: MembershipStatus;
  choir: {
    id: string;
    code: ChoirCode;
    name: string;
  };
  profile: {
    id: string;
    name: string;
  } | null;
}

export interface AdminUserListItem {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  gender: Gender;
  isEmailVerified: boolean;
  isSuperAdmin: boolean;
  status: UserStatus;
  lastLoginAt: string | null;
  createdAt: string;
  _count: {
    memberships: number;
  };
  memberships?: AdminUserMembershipSummary[];
}

export interface AdminListUsersParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: UserStatus | '';
}

export interface AdminUpdateUserStatusRequest {
  status: 'ACTIVE' | 'DISABLED';
}

export interface UpdateMyProfileRequest {
  firstName?: string;
  lastName?: string;
  phone?: string;
  gender?: Gender;
}

export interface ChangeMyPasswordRequest {
  currentPassword: string;
  newPassword: string;
}
