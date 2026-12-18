export interface AppConfiguration {
  app: {
    nodeEnv: string;
    isProduction: boolean;
    port: number;
    apiPrefix: string;
    name: string;
    frontendOrigins: string[];
    forceHttps: boolean;
    trustProxy: boolean;
    cookieSameSite: 'lax' | 'strict' | 'none';
    cookieSecure: boolean;
    cookieDomain: string;
  };
  auth: {
    jwtAccessSecret: string;
    jwtAccessExpiresIn: string;
    refreshTokenTtlDays: number;
    tokenHmacSecret: string;
    otpTtlMinutes: number;
    otpMaxAttempts: number;
    otpResendCooldownSeconds: number;
    passwordResetTtlMinutes: number;
    loginMaxAttempts: number;
    loginLockMinutes: number;
  };
  throttle: {
    ttlSeconds: number;
    limit: number;
  };
  mail: {
    enabled: boolean;
    host: string;
    port: number;
    secure: boolean;
    user: string;
    password: string;
    from: string;
  };
  storage: {
    driver: 's3' | 'local';
    s3Endpoint: string;
    s3Region: string;
    s3Bucket: string;
    s3AccessKeyId: string;
    s3SecretAccessKey: string;
    s3ForcePathStyle: boolean;
    signedUrlTtlSeconds: number;
    maxImageSizeBytes: number;
    maxAudioSizeBytes: number;
    maxVideoSizeBytes: number;
  };
  fcm: {
    enabled: boolean;
    projectId: string;
    clientEmail: string;
    privateKey: string;
  };
}

export const configuration = (): AppConfiguration => {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const originsRaw = process.env.FRONTEND_ORIGINS ?? 'http://localhost:4200';
  const frontendOrigins = originsRaw
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  return {
    app: {
      nodeEnv,
      isProduction: nodeEnv === 'production',
      port: Number(process.env.PORT ?? 3000),
      apiPrefix: process.env.API_PREFIX ?? 'api/v1',
      name: process.env.APP_NAME ?? 'Chorale EBA API',
      frontendOrigins,
      forceHttps: process.env.FORCE_HTTPS === 'true',
      trustProxy: process.env.TRUST_PROXY === 'true',
      cookieSameSite:
        (process.env.COOKIE_SAMESITE as 'lax' | 'strict' | 'none') ?? 'lax',
      cookieSecure:
        process.env.COOKIE_SECURE !== undefined
          ? process.env.COOKIE_SECURE === 'true'
          : nodeEnv === 'production',
      cookieDomain: process.env.COOKIE_DOMAIN ?? '',
    },
    auth: {
      jwtAccessSecret: process.env.JWT_ACCESS_SECRET ?? '',
      jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? '15m',
      refreshTokenTtlDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 30),
      tokenHmacSecret: process.env.TOKEN_HMAC_SECRET ?? '',
      otpTtlMinutes: Number(process.env.OTP_TTL_MINUTES ?? 5),
      otpMaxAttempts: Number(process.env.OTP_MAX_ATTEMPTS ?? 5),
      otpResendCooldownSeconds: Number(process.env.OTP_RESEND_COOLDOWN_SECONDS ?? 60),
      passwordResetTtlMinutes: Number(process.env.PASSWORD_RESET_TTL_MINUTES ?? 15),
      loginMaxAttempts: Number(process.env.LOGIN_MAX_ATTEMPTS ?? 5),
      loginLockMinutes: Number(process.env.LOGIN_LOCK_MINUTES ?? 15),
    },
    throttle: {
      ttlSeconds: Number(process.env.THROTTLE_GLOBAL_TTL_SECONDS ?? 60),
      limit: Number(process.env.THROTTLE_GLOBAL_LIMIT ?? 120),
    },
    mail: {
      enabled: process.env.MAIL_ENABLED === 'true',
      host: process.env.MAIL_HOST ?? '',
      port: Number(process.env.MAIL_PORT ?? 587),
      secure: process.env.MAIL_SECURE === 'true',
      user: process.env.MAIL_USER ?? '',
      password: process.env.MAIL_PASSWORD ?? '',
      from: process.env.MAIL_FROM ?? 'Chorale EBA <no-reply@ebachorale.local>',
    },
    storage: {
      driver: (process.env.STORAGE_DRIVER as 's3' | 'local') ?? 's3',
      s3Endpoint: process.env.S3_ENDPOINT ?? '',
      s3Region: process.env.S3_REGION ?? 'eu-west-3',
      s3Bucket: process.env.S3_BUCKET ?? 'eba-chorale-media',
      s3AccessKeyId: process.env.S3_ACCESS_KEY_ID ?? '',
      s3SecretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? '',
      s3ForcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
      signedUrlTtlSeconds: Number(process.env.FILE_SIGNED_URL_TTL_SECONDS ?? 900),
      maxImageSizeBytes: Number(process.env.FILE_MAX_IMAGE_SIZE_MB ?? 10) * 1024 * 1024,
      maxAudioSizeBytes: Number(process.env.FILE_MAX_AUDIO_SIZE_MB ?? 50) * 1024 * 1024,
      maxVideoSizeBytes: Number(process.env.FILE_MAX_VIDEO_SIZE_MB ?? 100) * 1024 * 1024,
    },
    fcm: {
      enabled: process.env.FCM_ENABLED === 'true',
      projectId: process.env.FCM_PROJECT_ID ?? '',
      clientEmail: process.env.FCM_CLIENT_EMAIL ?? '',
      privateKey: (process.env.FCM_PRIVATE_KEY ?? '').replace(/\\n/g, '\n'),
    },
  };
};
