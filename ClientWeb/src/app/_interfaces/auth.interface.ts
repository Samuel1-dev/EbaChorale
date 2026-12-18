export type Gender = 'MALE' | 'FEMALE' | 'OTHER';
export type UserStatus = 'PENDING_VERIFICATION' | 'ACTIVE' | 'DISABLED';
export type DeviceType = 'ANDROID' | 'IOS' | 'WEB' | 'UNKNOWN';
export type ChoirCode = 'FILS_D_ASAPH' | 'ADONAI' | 'MODERNE';
export type ChoirRole =
  | 'PRESIDENT'
  | 'TREASURER'
  | 'SECRETARY'
  | 'CONDUCTOR'
  | 'SPIRITUAL_ADVISOR'
  | 'MEMBER';
export type MembershipStatus =
  | 'PENDING'
  | 'ACTIVE'
  | 'REJECTED'
  | 'SUSPENDED'
  | 'LEFT';

export interface AdminUserProfile {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  gender: Gender;
  profilePhotoFileId: string | null;
  isEmailVerified: boolean;
  isSuperAdmin: boolean;
  status?: UserStatus;
  lastLoginAt?: string | null;
  createdAt?: string;
}

export interface AdminLoginRequest {
  email: string;
  password: string;
  deviceType: DeviceType;
  deviceInfo: string;
}

export interface AdminCookieAuthResponse {
  expiresIn: string;
  sessionId: string;
  user: AdminUserProfile;
  authMode: 'cookie';
  csrfToken: string;
}

export interface CsrfResponse {
  csrfToken: string;
}

export interface ActiveSession {
  id: string;
  deviceType: DeviceType;
  deviceInfo: string | null;
  ipAddress: string | null;
  status: string;
  lastActivityAt: string;
  expiresAt: string;
  createdAt: string;
  isCurrent: boolean;
}
