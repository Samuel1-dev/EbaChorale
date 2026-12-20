import { ChoirRole, MembershipStatus } from './auth.interface';

export interface AdminChoirSummary {
  id: string;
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

export interface ChoirRolesResponse {
  standardRoles: StandardRoleEntry[];
  availablePermissions: string[];
}

export interface AdminMembershipItem {
  id: string;
  userId: string | null;
  choirId: string;
  memberNameSnapshot: string;
  role: ChoirRole;
  status: MembershipStatus;
  voicePart: string | null;
  bio: string | null;
  joinedAt: string | null;
  requestedAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
  choir?: {
    id: string;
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
  status?: MembershipStatus;
  voicePart?: string;
  bio?: string;
}

export interface AdminUpdateMembershipRequest {
  role?: ChoirRole;
  status?: MembershipStatus;
  voicePart?: string;
  bio?: string;
}

export interface UpdateMemberPermissionsRequest {
  grant?: string[];
  revoke?: string[];
  resetToRole?: boolean;
}
