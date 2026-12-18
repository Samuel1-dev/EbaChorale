import { ChoirMembership, ChoirRole } from '@prisma/client';

export interface AuthenticatedUser {
  userId: string;
  sessionId: string;
  email: string;
  isSuperAdmin: boolean;
}

export interface ChoirContext {
  choirId: string;
  membership: ChoirMembership | null;
  role: ChoirRole | null;
  permissions: string[];
  isSuperAdminBypass: boolean;
}
