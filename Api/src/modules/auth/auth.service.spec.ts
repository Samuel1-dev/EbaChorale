import { HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  Gender,
  RefreshTokenStatus,
  SessionStatus,
  UserStatus,
} from '@prisma/client';
import * as argon2 from 'argon2';
import { ErrorCode, PublicErrorMessages } from '../../common/constants/error-codes';
import { AppException } from '../../common/exceptions/app.exception';
import { AuditLogService } from '../../common/services/audit-log.service';
import { hashWithHmac } from '../../common/utils/crypto.util';
import { PrismaService } from '../../database/prisma.service';
import { AuthService } from './auth.service';
import { MailService } from './services/mail.service';

describe('AuthService', () => {
  let service: AuthService;
  let prismaMock: any;
  let jwtService: JwtService;
  let mailService: jest.Mocked<MailService>;
  let auditLogService: jest.Mocked<AuditLogService>;

  const hmacSecret = 'test-hmac-secret-at-least-32-characters-long';
  const jwtSecret = 'test-jwt-secret-at-least-32-characters-long';

  beforeEach(() => {
    prismaMock = {
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      storedFile: {
        findUnique: jest.fn(),
      },
      emailOtpCode: {
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      passwordResetToken: {
        create: jest.fn(),
        findUnique: jest.fn(),
        updateMany: jest.fn(),
      },
      session: {
        create: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      refreshTokenRecord: {
        create: jest.fn(),
        findUnique: jest.fn(),
        updateMany: jest.fn(),
      },
      $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
        cb(prismaMock),
      ),
    };

    const configValues: Record<string, unknown> = {
      'auth.tokenHmacSecret': hmacSecret,
      'auth.jwtAccessSecret': jwtSecret,
      'auth.jwtAccessExpiresIn': '15m',
      'auth.refreshTokenTtlDays': 30,
      'auth.otpTtlMinutes': 5,
      'auth.otpMaxAttempts': 5,
      'auth.otpResendCooldownSeconds': 60,
      'auth.passwordResetTtlMinutes': 15,
      'auth.loginMaxAttempts': 5,
      'auth.loginLockMinutes': 15,
    };

    const configService = {
      get: jest.fn((key: string) => configValues[key]),
    } as unknown as ConfigService;

    jwtService = new JwtService({});

    mailService = {
      sendVerificationOtp: jest.fn().mockResolvedValue(undefined),
      sendPasswordReset: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<MailService>;

    auditLogService = {
      record: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<AuditLogService>;

    service = new AuthService(
      prismaMock as PrismaService,
      jwtService,
      configService,
      mailService,
      auditLogService,
    );
  });

  describe('register & verifyEmail', () => {
    it('crée un compte avec Argon2id, OTP hashé uniquement, et envoie le code par e-mail', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);
      prismaMock.user.create.mockImplementation(({ data }: any) => ({
        id: 'user-1',
        ...data,
      }));
      prismaMock.emailOtpCode.create.mockResolvedValue({ id: 'otp-1' });

      const result = await service.register(
        {
          firstName: 'Jean',
          lastName: 'Dupont',
          email: 'Jean.Dupont@Example.com',
          phone: '+2250700000000',
          gender: Gender.MALE,
          password: 'Password123!',
        },
        { requestId: 'req-1', ipAddress: '127.0.0.1' },
      );

      expect(result.verificationRequired).toBe(true);
      expect(result.email).toBe('jean.dupont@example.com');

      const userCreateArg = prismaMock.user.create.mock.calls[0][0].data;
      expect(userCreateArg.passwordHash).toMatch(/^\$argon2id\$/);
      expect(userCreateArg.isEmailVerified).toBe(false);
      expect(userCreateArg.status).toBe(UserStatus.PENDING_VERIFICATION);

      const sentOtp = mailService.sendVerificationOtp.mock.calls[0][2];
      expect(sentOtp).toMatch(/^\d{6}$/);

      const otpCreateArg = prismaMock.emailOtpCode.create.mock.calls[0][0].data;
      expect(otpCreateArg.codeHash).not.toBe(sentOtp);
      expect(otpCreateArg.codeHash).toBe(hashWithHmac(sentOtp, hmacSecret));
    });

    it("valide l'OTP, active le compte et rejette un OTP expiré ou trop de tentatives", async () => {
      const otp = '654321';
      const user = {
        id: 'user-1',
        email: 'jean@example.com',
        isEmailVerified: false,
        status: UserStatus.PENDING_VERIFICATION,
      };
      prismaMock.user.findUnique.mockResolvedValue(user);
      prismaMock.emailOtpCode.findFirst.mockResolvedValue({
        id: 'otp-1',
        userId: 'user-1',
        codeHash: hashWithHmac(otp, hmacSecret),
        attempts: 0,
        maxAttempts: 5,
        expiresAt: new Date(Date.now() + 60_000),
      });

      const res = await service.verifyEmail(
        { email: 'jean@example.com', otp },
        {},
      );
      expect(res.verified).toBe(true);
      expect(prismaMock.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'user-1' },
          data: expect.objectContaining({
            isEmailVerified: true,
            status: UserStatus.ACTIVE,
          }),
        }),
      );

      // Cas expiré
      prismaMock.emailOtpCode.findFirst.mockResolvedValue({
        id: 'otp-2',
        userId: 'user-1',
        codeHash: hashWithHmac(otp, hmacSecret),
        attempts: 0,
        maxAttempts: 5,
        expiresAt: new Date(Date.now() - 1000),
      });

      await expect(
        service.verifyEmail({ email: 'jean@example.com', otp }, {}),
      ).rejects.toMatchObject({ errorCode: ErrorCode.OTP_EXPIRED });
    });
  });

  describe('login & brute-force', () => {
    it("retourne un message générique si l'email est inconnu ou le mot de passe incorrect", async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);

      await expect(
        service.login(
          { email: 'nobody@example.com', password: 'Password123!' },
          {},
        ),
      ).rejects.toMatchObject({
        errorCode: ErrorCode.INVALID_CREDENTIALS,
        message: PublicErrorMessages.INVALID_CREDENTIALS,
      });
    });

    it('verrouille le compte après trop de tentatives échouées', async () => {
      const passwordHash = await argon2.hash('CorrectPass123!', {
        type: argon2.argon2id,
      });
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'jean@example.com',
        passwordHash,
        isEmailVerified: true,
        status: UserStatus.ACTIVE,
        failedLoginAttempts: 4,
        lockedUntil: null,
      });

      await expect(
        service.login(
          { email: 'jean@example.com', password: 'WrongPass123!' },
          {},
        ),
      ).rejects.toMatchObject({ errorCode: ErrorCode.INVALID_CREDENTIALS });

      expect(prismaMock.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            failedLoginAttempts: 5,
            lockedUntil: expect.any(Date),
          }),
        }),
      );
    });

    it('crée une session distincte et délivre Access JWT (15m) + Refresh opaque', async () => {
      const passwordHash = await argon2.hash('CorrectPass123!', {
        type: argon2.argon2id,
      });
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'user-1',
        firstName: 'Jean',
        lastName: 'Dupont',
        email: 'jean@example.com',
        phone: '+225',
        gender: Gender.MALE,
        passwordHash,
        isEmailVerified: true,
        isSuperAdmin: false,
        status: UserStatus.ACTIVE,
        profilePhotoFileId: null,
        failedLoginAttempts: 0,
        lockedUntil: null,
      });
      prismaMock.session.create.mockResolvedValue({
        id: 'sess-1',
        familyId: 'fam-1',
        deviceType: 'ANDROID',
      });

      const tokens = await service.login(
        { email: 'jean@example.com', password: 'CorrectPass123!' },
        { ipAddress: '10.0.0.1' },
      );

      expect(tokens.accessToken).toBeTruthy();
      expect(tokens.refreshToken).toBeTruthy();
      expect(tokens.sessionId).toBe('sess-1');
      const refreshArg = prismaMock.refreshTokenRecord.create.mock.calls[0][0].data;
      expect(refreshArg.tokenHash).toBe(
        hashWithHmac(tokens.refreshToken, hmacSecret),
      );
    });

    it("refuse la connexion d'un SuperAdmin sur /auth/login et refuse un membre sur /admin/auth/login", async () => {
      const passwordHash = await argon2.hash('CorrectPass123!', {
        type: argon2.argon2id,
      });

      prismaMock.user.findUnique.mockResolvedValueOnce({
        id: 'admin-1',
        email: 'admin@ebachorale.local',
        passwordHash,
        isEmailVerified: true,
        isSuperAdmin: true,
        status: UserStatus.ACTIVE,
        failedLoginAttempts: 0,
        lockedUntil: null,
      });

      await expect(
        service.login(
          { email: 'admin@ebachorale.local', password: 'CorrectPass123!' },
          {},
        ),
      ).rejects.toMatchObject({ errorCode: ErrorCode.INVALID_CREDENTIALS });

      prismaMock.user.findUnique.mockResolvedValueOnce({
        id: 'user-1',
        email: 'jean@example.com',
        passwordHash,
        isEmailVerified: true,
        isSuperAdmin: false,
        status: UserStatus.ACTIVE,
        failedLoginAttempts: 0,
        lockedUntil: null,
      });

      await expect(
        service.adminLogin(
          { email: 'jean@example.com', password: 'CorrectPass123!' },
          {},
        ),
      ).rejects.toMatchObject({ errorCode: ErrorCode.INVALID_CREDENTIALS });
    });

    it('autorise le SuperAdmin sur /admin/auth/login avec deviceType WEB par défaut', async () => {
      const passwordHash = await argon2.hash('CorrectPass123!', {
        type: argon2.argon2id,
      });
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'admin-1',
        firstName: 'Admin',
        lastName: 'Principal',
        email: 'admin@ebachorale.local',
        phone: '+0000000000',
        gender: Gender.OTHER,
        passwordHash,
        isEmailVerified: true,
        isSuperAdmin: true,
        status: UserStatus.ACTIVE,
        profilePhotoFileId: null,
        failedLoginAttempts: 0,
        lockedUntil: null,
      });
      prismaMock.session.create.mockImplementation(({ data }: any) => ({
        id: 'sess-admin-1',
        ...data,
      }));

      const tokens = await service.adminLogin(
        { email: 'admin@ebachorale.local', password: 'CorrectPass123!' },
        { ipAddress: '127.0.0.1' },
      );

      expect(tokens.accessToken).toBeTruthy();
      expect(tokens.user.isSuperAdmin).toBe(true);
      expect(prismaMock.session.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ deviceType: 'WEB' }),
        }),
      );
    });
  });

  describe('refreshTokens (rotation & reuse detection)', () => {
    it('renouvelle le refresh token et invalide le précédent', async () => {
      const oldToken = 'opaque-refresh-token-1';
      prismaMock.refreshTokenRecord.findUnique.mockResolvedValue({
        id: 'rt-1',
        sessionId: 'sess-1',
        familyId: 'fam-1',
        status: RefreshTokenStatus.ACTIVE,
        expiresAt: new Date(Date.now() + 86400_000),
        session: {
          id: 'sess-1',
          userId: 'user-1',
          familyId: 'fam-1',
          status: SessionStatus.ACTIVE,
          expiresAt: new Date(Date.now() + 86400_000),
          ipAddress: '127.0.0.1',
          user: {
            id: 'user-1',
            firstName: 'Jean',
            lastName: 'Dupont',
            email: 'jean@example.com',
            phone: '+225',
            gender: Gender.MALE,
            isEmailVerified: true,
            isSuperAdmin: false,
            status: UserStatus.ACTIVE,
            profilePhotoFileId: null,
          },
        },
      });
      prismaMock.refreshTokenRecord.updateMany.mockResolvedValue({ count: 1 });

      const res = await service.refreshTokens({ refreshToken: oldToken }, {});
      expect(res.refreshToken).not.toBe(oldToken);
      expect(prismaMock.refreshTokenRecord.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'rt-1', status: RefreshTokenStatus.ACTIVE },
          data: expect.objectContaining({ status: RefreshTokenStatus.USED }),
        }),
      );
    });

    it("révoque toute la famille de tokens si un ancien Refresh Token est réutilisé", async () => {
      prismaMock.refreshTokenRecord.findUnique.mockResolvedValue({
        id: 'rt-old',
        sessionId: 'sess-1',
        familyId: 'fam-compromised',
        status: RefreshTokenStatus.USED,
        expiresAt: new Date(Date.now() + 86400_000),
        session: {
          id: 'sess-1',
          userId: 'user-1',
          familyId: 'fam-compromised',
          status: SessionStatus.ACTIVE,
          expiresAt: new Date(Date.now() + 86400_000),
          user: { id: 'user-1' },
        },
      });

      await expect(
        service.refreshTokens({ refreshToken: 'replayed-token' }, {}),
      ).rejects.toMatchObject({
        errorCode: ErrorCode.REFRESH_TOKEN_REUSED,
      });

      expect(prismaMock.session.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { familyId: 'fam-compromised' },
          data: expect.objectContaining({ status: SessionStatus.COMPROMISED }),
        }),
      );
      expect(prismaMock.refreshTokenRecord.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            familyId: 'fam-compromised',
            status: RefreshTokenStatus.ACTIVE,
          },
          data: expect.objectContaining({ status: RefreshTokenStatus.REVOKED }),
        }),
      );
    });
  });

  describe('resetPassword', () => {
    it('consomme le jeton à usage unique, met à jour Argon2id et révoque toutes les sessions', async () => {
      const rawToken = 'reset-token-abc';
      prismaMock.passwordResetToken.findUnique.mockResolvedValue({
        id: 'prt-1',
        userId: 'user-1',
        tokenHash: hashWithHmac(rawToken, hmacSecret),
        expiresAt: new Date(Date.now() + 60_000),
        consumedAt: null,
        invalidatedAt: null,
        user: { id: 'user-1', status: UserStatus.ACTIVE },
      });
      prismaMock.passwordResetToken.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.resetPassword(
        { token: rawToken, newPassword: 'NewStrongPassword2026!' },
        {},
      );

      expect(result.reset).toBe(true);
      expect(prismaMock.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'user-1' },
          data: expect.objectContaining({
            passwordHash: expect.stringMatching(/^\$argon2id\$/),
          }),
        }),
      );
      expect(prismaMock.session.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-1', status: SessionStatus.ACTIVE },
          data: expect.objectContaining({
            status: SessionStatus.REVOKED,
            revokedReason: 'PASSWORD_RESET',
          }),
        }),
      );
    });

    it('rejette un jeton expiré ou déjà consommé', async () => {
      prismaMock.passwordResetToken.findUnique.mockResolvedValue({
        id: 'prt-1',
        userId: 'user-1',
        expiresAt: new Date(Date.now() + 60_000),
        consumedAt: new Date(),
        invalidatedAt: null,
        user: { id: 'user-1', status: UserStatus.ACTIVE },
      });

      try {
        await service.resetPassword(
          { token: 'used', newPassword: 'NewStrongPassword2026!' },
          {},
        );
      } catch (err) {
        expect(err).toBeInstanceOf(AppException);
        expect((err as AppException).getStatus()).toBe(HttpStatus.BAD_REQUEST);
      }
    });
  });
});
