export const ErrorCode = {
  // Génériques & validation
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  BAD_REQUEST: 'BAD_REQUEST',
  INTERNAL_SERVER_ERROR: 'INTERNAL_SERVER_ERROR',
  RESOURCE_NOT_FOUND: 'RESOURCE_NOT_FOUND',
  CONFLICT: 'CONFLICT',
  TOO_MANY_REQUESTS: 'TOO_MANY_REQUESTS',

  // Authentification & 401
  ACCESS_TOKEN_EXPIRED: 'ACCESS_TOKEN_EXPIRED',
  SESSION_INVALID: 'SESSION_INVALID',
  TOKEN_REVOKED: 'TOKEN_REVOKED',
  REFRESH_TOKEN_EXPIRED: 'REFRESH_TOKEN_EXPIRED',
  REFRESH_TOKEN_REUSED: 'REFRESH_TOKEN_REUSED',
  ACCOUNT_DISABLED: 'ACCOUNT_DISABLED',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  ACCOUNT_LOCKED: 'ACCOUNT_LOCKED',
  EMAIL_NOT_VERIFIED: 'EMAIL_NOT_VERIFIED',
  OTP_INVALID: 'OTP_INVALID',
  OTP_EXPIRED: 'OTP_EXPIRED',
  OTP_MAX_ATTEMPTS: 'OTP_MAX_ATTEMPTS',
  OTP_RESEND_COOLDOWN: 'OTP_RESEND_COOLDOWN',
  PASSWORD_RESET_TOKEN_INVALID: 'PASSWORD_RESET_TOKEN_INVALID',

  // Autorisations (403)
  FORBIDDEN: 'FORBIDDEN',
  CHOIR_MEMBERSHIP_REQUIRED: 'CHOIR_MEMBERSHIP_REQUIRED',
  CHOIR_PERMISSION_DENIED: 'CHOIR_PERMISSION_DENIED',
  SUPER_ADMIN_REQUIRED: 'SUPER_ADMIN_REQUIRED',

  // Règles métier
  BUSINESS_RULE_VIOLATION: 'BUSINESS_RULE_VIOLATION',
  PRESIDENT_ALREADY_EXISTS: 'PRESIDENT_ALREADY_EXISTS',
  FILE_VALIDATION_ERROR: 'FILE_VALIDATION_ERROR',
  STORAGE_ERROR: 'STORAGE_ERROR',
} as const;

export type ErrorCodeType = (typeof ErrorCode)[keyof typeof ErrorCode];

export const PublicErrorMessages = {
  INVALID_REQUEST_DATA: 'Une erreur est survenue lors du traitement de votre demande.',
  INVALID_CREDENTIALS: 'Adresse e-mail ou mot de passe incorrect.',
  EMAIL_NOT_VERIFIED: 'Veuillez vérifier votre adresse e-mail.',
  FORBIDDEN: "Vous n'êtes pas autorisé à effectuer cette opération.",
  NOT_FOUND: 'La ressource demandée est introuvable.',
  INTERNAL_ERROR: 'Une erreur interne est survenue. Veuillez réessayer ultérieurement.',
  TOO_MANY_ATTEMPTS: 'Trop de tentatives. Veuillez réessayer ultérieurement.',
  SESSION_INVALID: 'Votre session a expiré ou n\'est plus valide. Veuillez vous reconnecter.',
  PLEASE_RELOGIN: 'Veuillez vous reconnecter.',
  ACCESS_TOKEN_EXPIRED: 'Votre session temporaire a expiré.',
  CONFLICT: 'Cette opération est en conflit avec des données existantes.',
  PRESIDENT_ALREADY_EXISTS: 'Cette chorale possède déjà un président actif.',
} as const;
