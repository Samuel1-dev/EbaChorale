import { ChoirCode, ChoirRole, MembershipStatus } from './auth.interface';

export interface AdminChoirSummary {
  id: string;
  code: ChoirCode;
  name: string;
  description: string | null;
  photoFileId: string | null;
  settings: Record<string, unknown>;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count: {
    memberships: number;
    songs: number;
    events: number;
    rehearsals?: number;
    contributionCampaigns?: number;
  };
  memberships?: Array<{
    id: string;
    memberNameSnapshot: string;
    userId: string | null;
    user: {
      id: string;
      firstName: string;
      lastName: string;
      email: string;
    } | null;
  }>;
}

export interface AdminDashboardData {
  totalUsers: number;
  activeUsers: number;
  activeSessions: number;
  choirs: AdminChoirSummary[];
}

export interface AdminUpdateChoirRequest {
  name?: string;
  description?: string;
  isActive?: boolean;
}

export interface AdminAssignPresidentRequest {
  userId: string;
}

export interface StandardRoleEntry {
  role: ChoirRole;
  permissions: string[];
}

export interface CustomProfileItem {
  id: string;
  choirId: string | null;
  choir?: {
    id: string;
    code: ChoirCode;
    name: string;
  } | null;
  isGlobal: boolean;
  code: string;
  name: string;
  description: string | null;
  baseRole: ChoirRole;
  isActive: boolean;
  membersCount?: number;
  permissions: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ChoirRolesResponse {
  standardRoles: StandardRoleEntry[];
  customProfiles: CustomProfileItem[];
  availablePermissions: string[];
}

export interface CreateChoirProfileRequest {
  choirId?: string | null;
  code?: string;
  name: string;
  description?: string;
  baseRole: ChoirRole;
  permissions: string[];
}

export interface UpdateChoirProfileRequest {
  name?: string;
  description?: string;
  baseRole?: ChoirRole;
  isActive?: boolean;
  permissions?: string[];
}

export interface AdminMembershipItem {
  id: string;
  userId: string | null;
  choirId: string;
  memberNameSnapshot: string;
  role: ChoirRole;
  profileId: string | null;
  status: MembershipStatus;
  voicePart: string | null;
  bio: string | null;
  joinedAt: string | null;
  requestedAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
  choir?: {
    id: string;
    code: ChoirCode;
    name: string;
  };
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    gender: string;
    profilePhotoFileId?: string | null;
    status: string;
  } | null;
  profile: {
    id: string;
    code: string;
    name: string;
    baseRole?: ChoirRole;
  } | null;
  permissionOverrides?: Array<{
    permission: string;
    isGranted: boolean;
  }>;
}

export interface AdminListMembershipRequestsParams {
  page?: number;
  limit?: number;
  search?: string;
  choirId?: string;
  status?: MembershipStatus | '';
}

export interface AdminUpsertMembershipRequest {
  userId: string;
  role?: ChoirRole;
  profileId?: string | null;
  status?: MembershipStatus;
  voicePart?: string;
  bio?: string;
}

export interface AdminUpdateMembershipRequest {
  role?: ChoirRole;
  profileId?: string | null;
  status?: MembershipStatus;
  voicePart?: string;
  bio?: string;
}

export interface UpdateMemberPermissionsRequest {
  grant?: string[];
  revoke?: string[];
  resetToRole?: boolean;
}
