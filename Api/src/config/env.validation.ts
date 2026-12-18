import * as Joi from 'joi';

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().port().default(3000),
  API_PREFIX: Joi.string().default('api/v1'),
  APP_NAME: Joi.string().default('Chorale EBA API'),
  FRONTEND_ORIGINS: Joi.string().default('http://localhost:4200'),
  FORCE_HTTPS: Joi.boolean().default(false),
  TRUST_PROXY: Joi.boolean().default(false),
  COOKIE_SAMESITE: Joi.string().valid('lax', 'strict', 'none').default('lax'),
  COOKIE_SECURE: Joi.boolean().optional(),
  COOKIE_DOMAIN: Joi.string().allow('').default(''),

  DATABASE_URL: Joi.string().uri({ scheme: ['postgresql', 'postgres'] }).required(),

  JWT_ACCESS_SECRET: Joi.string()
    .min(32)
    .when('NODE_ENV', {
      is: 'production',
      then: Joi.string().pattern(/^(?!.*CHANGE_ME).*$/),
    })
    .required(),
  JWT_ACCESS_EXPIRES_IN: Joi.string().default('15m'),
  REFRESH_TOKEN_TTL_DAYS: Joi.number().integer().min(1).max(30).default(30),
  TOKEN_HMAC_SECRET: Joi.string()
    .min(32)
    .when('NODE_ENV', {
      is: 'production',
      then: Joi.string().pattern(/^(?!.*CHANGE_ME).*$/),
    })
    .required(),

  OTP_TTL_MINUTES: Joi.number().integer().min(1).max(15).default(5),
  OTP_MAX_ATTEMPTS: Joi.number().integer().min(1).max(10).default(5),
  OTP_RESEND_COOLDOWN_SECONDS: Joi.number().integer().min(15).max(600).default(60),
  PASSWORD_RESET_TTL_MINUTES: Joi.number().integer().min(5).max(60).default(15),

  THROTTLE_GLOBAL_TTL_SECONDS: Joi.number().integer().min(1).default(60),
  THROTTLE_GLOBAL_LIMIT: Joi.number().integer().min(10).default(120),
  LOGIN_MAX_ATTEMPTS: Joi.number().integer().min(3).max(20).default(5),
  LOGIN_LOCK_MINUTES: Joi.number().integer().min(1).max(120).default(15),

  MAIL_ENABLED: Joi.boolean().default(false),
  MAIL_HOST: Joi.string().allow('').default(''),
  MAIL_PORT: Joi.number().port().default(587),
  MAIL_SECURE: Joi.boolean().default(false),
  MAIL_USER: Joi.string().allow('').default(''),
  MAIL_PASSWORD: Joi.string().allow('').default(''),
  MAIL_FROM: Joi.string().default('Chorale EBA <no-reply@ebachorale.local>'),

  STORAGE_DRIVER: Joi.string().valid('s3', 'local').default('s3'),
  S3_ENDPOINT: Joi.string().allow('').default(''),
  S3_REGION: Joi.string().default('eu-west-3'),
  S3_BUCKET: Joi.string().allow('').default('eba-chorale-media'),
  S3_ACCESS_KEY_ID: Joi.string().allow('').default(''),
  S3_SECRET_ACCESS_KEY: Joi.string().allow('').default(''),
  S3_FORCE_PATH_STYLE: Joi.boolean().default(false),
  FILE_SIGNED_URL_TTL_SECONDS: Joi.number().integer().min(60).max(3600).default(900),
  FILE_MAX_IMAGE_SIZE_MB: Joi.number().integer().min(1).max(25).default(10),
  FILE_MAX_AUDIO_SIZE_MB: Joi.number().integer().min(1).max(100).default(50),
  FILE_MAX_VIDEO_SIZE_MB: Joi.number().integer().min(1).max(500).default(100),

  FCM_ENABLED: Joi.boolean().default(false),
  FCM_PROJECT_ID: Joi.string().allow('').default(''),
  FCM_CLIENT_EMAIL: Joi.string().allow('').default(''),
  FCM_PRIVATE_KEY: Joi.string().allow('').default(''),

  SUPER_ADMIN_EMAIL: Joi.string().email({ tlds: { allow: false } }).allow('').default(''),
  SUPER_ADMIN_PASSWORD: Joi.string().allow('').default(''),
  SUPER_ADMIN_FIRST_NAME: Joi.string().allow('').default('Administrateur'),
  SUPER_ADMIN_LAST_NAME: Joi.string().allow('').default('Principal'),

  SEED_PRESIDENT_PASSWORD: Joi.string().allow('').default(''),
  SEED_PRESIDENT_FILS_D_ASAPH_EMAIL: Joi.string().email({ tlds: { allow: false } }).allow('').default(''),
  SEED_PRESIDENT_ADONAI_EMAIL: Joi.string().email({ tlds: { allow: false } }).allow('').default(''),
  SEED_PRESIDENT_MODERNE_EMAIL: Joi.string().email({ tlds: { allow: false } }).allow('').default(''),
});
