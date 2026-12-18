import { environment } from '../../environments/environment';

export const API_CONFIG = {
  baseUrl: environment.apiUrl,
  csrfCookieName: 'eba_csrf_token',
  csrfHeaderName: 'X-XSRF-TOKEN',
  authModeHeaderName: 'X-Auth-Mode',
  authModeCookieValue: 'cookie',
} as const;

export const API_PATHS = {
  auth: {
    csrf: '/auth/csrf',
    adminLogin: '/admin/auth/login',
    refresh: '/auth/refresh',
    logout: '/auth/logout',
    logoutAll: '/auth/logout-all',
    sessions: '/auth/sessions',
    sessionById: (sessionId: string) => `/auth/sessions/${sessionId}`,
  },
  users: {
    me: '/users/me',
    myPassword: '/users/me/password',
  },
  notifications: {
    list: '/notifications',
    readAll: '/notifications/read-all',
    markRead: (id: string) => `/notifications/${id}/read`,
  },
  admin: {
    dashboard: '/admin/dashboard',
    users: '/admin/users',
    userById: (userId: string) => `/admin/users/${userId}`,
    userStatus: (userId: string) => `/admin/users/${userId}/status`,
    profiles: '/admin/profiles',
    profileById: (profileId: string) => `/admin/profiles/${profileId}`,
    membershipRequests: '/admin/memberships/requests',
    chorales: '/admin/chorales',
    choraleById: (choirId: string) => `/admin/chorales/${choirId}`,
    choraleRoles: (choirId: string) => `/admin/chorales/${choirId}/roles`,
    choraleRolePermissions: (choirId: string, role: string) =>
      `/admin/chorales/${choirId}/roles/${role}/permissions`,
    choraleMemberships: (choirId: string) =>
      `/admin/chorales/${choirId}/memberships`,
    choraleMembershipById: (choirId: string, membershipId: string) =>
      `/admin/chorales/${choirId}/memberships/${membershipId}`,
    choraleMembershipPermissions: (choirId: string, membershipId: string) =>
      `/admin/chorales/${choirId}/memberships/${membershipId}/permissions`,
    assignPresident: (choirId: string) =>
      `/admin/chorales/${choirId}/assign-president`,
    auditLogs: '/admin/audit-logs',
    approveMembership: (choirId: string, membershipId: string) =>
      `/chorales/${choirId}/memberships/${membershipId}/approve`,
    rejectMembership: (choirId: string, membershipId: string) =>
      `/chorales/${choirId}/memberships/${membershipId}/reject`,
  },
} as const;

export const API_ENDPOINTS = {
  auth: {
    csrf: `${environment.apiUrl}${API_PATHS.auth.csrf}`,
    adminLogin: `${environment.apiUrl}${API_PATHS.auth.adminLogin}`,
    refresh: `${environment.apiUrl}${API_PATHS.auth.refresh}`,
    logout: `${environment.apiUrl}${API_PATHS.auth.logout}`,
    logoutAll: `${environment.apiUrl}${API_PATHS.auth.logoutAll}`,
    sessions: `${environment.apiUrl}${API_PATHS.auth.sessions}`,
    sessionById: (sessionId: string) =>
      `${environment.apiUrl}${API_PATHS.auth.sessionById(sessionId)}`,
  },
  users: {
    me: `${environment.apiUrl}${API_PATHS.users.me}`,
    myPassword: `${environment.apiUrl}${API_PATHS.users.myPassword}`,
  },
  notifications: {
    list: `${environment.apiUrl}${API_PATHS.notifications.list}`,
    readAll: `${environment.apiUrl}${API_PATHS.notifications.readAll}`,
    markRead: (id: string) =>
      `${environment.apiUrl}${API_PATHS.notifications.markRead(id)}`,
  },
  admin: {
    dashboard: `${environment.apiUrl}${API_PATHS.admin.dashboard}`,
    users: `${environment.apiUrl}${API_PATHS.admin.users}`,
    userById: (userId: string) =>
      `${environment.apiUrl}${API_PATHS.admin.userById(userId)}`,
    userStatus: (userId: string) =>
      `${environment.apiUrl}${API_PATHS.admin.userStatus(userId)}`,
    profiles: `${environment.apiUrl}${API_PATHS.admin.profiles}`,
    profileById: (profileId: string) =>
      `${environment.apiUrl}${API_PATHS.admin.profileById(profileId)}`,
    membershipRequests: `${environment.apiUrl}${API_PATHS.admin.membershipRequests}`,
    chorales: `${environment.apiUrl}${API_PATHS.admin.chorales}`,
    choraleById: (choirId: string) =>
      `${environment.apiUrl}${API_PATHS.admin.choraleById(choirId)}`,
    choraleRoles: (choirId: string) =>
      `${environment.apiUrl}${API_PATHS.admin.choraleRoles(choirId)}`,
    choraleRolePermissions: (choirId: string, role: string) =>
      `${environment.apiUrl}${API_PATHS.admin.choraleRolePermissions(choirId, role)}`,
    choraleMemberships: (choirId: string) =>
      `${environment.apiUrl}${API_PATHS.admin.choraleMemberships(choirId)}`,
    choraleMembershipById: (choirId: string, membershipId: string) =>
      `${environment.apiUrl}${API_PATHS.admin.choraleMembershipById(choirId, membershipId)}`,
    choraleMembershipPermissions: (choirId: string, membershipId: string) =>
      `${environment.apiUrl}${API_PATHS.admin.choraleMembershipPermissions(choirId, membershipId)}`,
    assignPresident: (choirId: string) =>
      `${environment.apiUrl}${API_PATHS.admin.assignPresident(choirId)}`,
    auditLogs: `${environment.apiUrl}${API_PATHS.admin.auditLogs}`,
    approveMembership: (choirId: string, membershipId: string) =>
      `${environment.apiUrl}${API_PATHS.admin.approveMembership(choirId, membershipId)}`,
    rejectMembership: (choirId: string, membershipId: string) =>
      `${environment.apiUrl}${API_PATHS.admin.rejectMembership(choirId, membershipId)}`,
  },
} as const;
