import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, type JwtSignOptions } from '@nestjs/jwt';
import {
  DeviceType,
  OtpPurpose,
  RefreshTokenStatus,
  SessionStatus,
  User,
  UserStatus,
} from '@prisma/client';
import * as argon2 from 'argon2';
import { ErrorCode, PublicErrorMessages } from '../../common/constants/error-codes';
import { AppException } from '../../common/exceptions/app.exception';
import { AuditLogService } from '../../common/services/audit-log.service';
import {
  constantTimeHexCompare,
  generateNumericOtp,
  generateOpaqueToken,
  generateUuid,
  hashWithHmac,
} from '../../common/utils/crypto.util';
import { PrismaService } from '../../database/prisma.service';
import {
  ForgotPasswordDto,
  LoginDto,
  RefreshTokenDto,
  RegisterDto,
  ResendOtpDto,
  ResetPasswordDto,
  VerifyEmailDto,
  VerifyResetTokenDto,
} from './dto/auth.dto';
import { MailService } from './services/mail.service';

export interface AuthTokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
  sessionId: string;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    gender: string;
    isEmailVerified: boolean;
    isSuperAdmin: boolean;
    profilePhotoFileId: string | null;
  };
}

@Injectable()
export class AuthService {
  private readonly tokenHmacSecret: string;
  private readonly jwtAccessSecret: string;
  private readonly jwtAccessExpiresIn: string;
  private readonly refreshTokenTtlDays: number;
  private readonly otpTtlMinutes: number;
  private readonly otpMaxAttempts: number;
  private readonly otpResendCooldownSeconds: number;
  private readonly passwordResetTtlMinutes: number;
  private readonly loginMaxAttempts: number;
  private readonly loginLockMinutes: number;
  private readonly dummyArgon2HashPromise: Promise<string>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly mailService: MailService,
    private readonly auditLogService: AuditLogService,
  ) {
    this.tokenHmacSecret =
      this.configService.get<string>('auth.tokenHmacSecret') ?? '';
    this.jwtAccessSecret =
      this.configService.get<string>('auth.jwtAccessSecret') ?? '';
    this.jwtAccessExpiresIn =
      this.configService.get<string>('auth.jwtAccessExpiresIn') ?? '15m';
    this.refreshTokenTtlDays =
      this.configService.get<number>('auth.refreshTokenTtlDays') ?? 30;
    this.otpTtlMinutes =
      this.configService.get<number>('auth.otpTtlMinutes') ?? 5;
    this.otpMaxAttempts =
      this.configService.get<number>('auth.otpMaxAttempts') ?? 5;
    this.otpResendCooldownSeconds =
      this.configService.get<number>('auth.otpResendCooldownSeconds') ?? 60;
    this.passwordResetTtlMinutes =
      this.configService.get<number>('auth.passwordResetTtlMinutes') ?? 15;
    this.loginMaxAttempts =
      this.configService.get<number>('auth.loginMaxAttempts') ?? 5;
    this.loginLockMinutes =
      this.configService.get<number>('auth.loginLockMinutes') ?? 15;
    this.dummyArgon2HashPromise = argon2.hash(generateOpaqueToken(32), {
      type: argon2.argon2id,
    });
  }

  async register(
    dto: RegisterDto,
    meta: { requestId?: string; ipAddress?: string },
  ): Promise<{ userId: string; email: string; verificationRequired: boolean }> {
    const normalizedEmail = this.normalizeEmail(dto.email);

    const existing = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });

    if (existing) {
      throw new AppException(
        PublicErrorMessages.CONFLICT,
        HttpStatus.CONFLICT,
        ErrorCode.CONFLICT,
      );
    }

    if (dto.profilePhotoFileId) {
      const file = await this.prisma.storedFile.findUnique({
        where: { id: dto.profilePhotoFileId },
        select: { id: true },
      });
      if (!file) {
        throw new AppException(
          PublicErrorMessages.INVALID_REQUEST_DATA,
          HttpStatus.BAD_REQUEST,
          ErrorCode.VALIDATION_ERROR,
        );
      }
    }

    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
    });

    const otpCode = generateNumericOtp(6);
    const otpHash = hashWithHmac(otpCode, this.tokenHmacSecret);
    const otpExpiresAt = new Date(
      Date.now() + this.otpTtlMinutes * 60 * 1000,
    );

    const user = await this.prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
          email: normalizedEmail,
          phone: dto.phone.trim(),
          gender: dto.gender,
          passwordHash,
          profilePhotoFileId: dto.profilePhotoFileId ?? null,
          isEmailVerified: false,
          status: UserStatus.PENDING_VERIFICATION,
        },
      });

      await tx.emailOtpCode.create({
        data: {
          userId: createdUser.id,
          codeHash: otpHash,
          purpose: OtpPurpose.EMAIL_VERIFICATION,
          maxAttempts: this.otpMaxAttempts,
          expiresAt: otpExpiresAt,
        },
      });

      return createdUser;
    });

    await this.mailService.sendVerificationOtp(
      user.email,
      user.firstName,
      otpCode,
      this.otpTtlMinutes,
    );

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId: user.id,
      action: 'AUTH_REGISTER',
      targetType: 'User',
      targetId: user.id,
      ipAddress: meta.ipAddress,
    });

    return {
      userId: user.id,
      email: user.email,
      verificationRequired: true,
    };
  }

  async verifyEmail(
    dto: VerifyEmailDto,
    meta: { requestId?: string; ipAddress?: string },
  ): Promise<{ verified: boolean }> {
    const normalizedEmail = this.normalizeEmail(dto.email);
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.OTP_INVALID,
      );
    }

    if (user.isEmailVerified && user.status === UserStatus.ACTIVE) {
      return { verified: true };
    }

    const latestOtp = await this.prisma.emailOtpCode.findFirst({
      where: {
        userId: user.id,
        purpose: OtpPurpose.EMAIL_VERIFICATION,
        consumedAt: null,
        invalidatedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!latestOtp) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.OTP_INVALID,
      );
    }

    const now = new Date();
    if (latestOtp.expiresAt <= now) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.OTP_EXPIRED,
      );
    }

    if (latestOtp.attempts >= latestOtp.maxAttempts) {
      throw new AppException(
        PublicErrorMessages.TOO_MANY_ATTEMPTS,
        HttpStatus.TOO_MANY_REQUESTS,
        ErrorCode.OTP_MAX_ATTEMPTS,
      );
    }

    const submittedHash = hashWithHmac(dto.otp.trim(), this.tokenHmacSecret);
    const matches = constantTimeHexCompare(submittedHash, latestOtp.codeHash);

    if (!matches) {
      const nextAttempts = latestOtp.attempts + 1;
      await this.prisma.emailOtpCode.update({
        where: { id: latestOtp.id },
        data: {
          attempts: nextAttempts,
          invalidatedAt: nextAttempts >= latestOtp.maxAttempts ? now : null,
        },
      });

      if (nextAttempts >= latestOtp.maxAttempts) {
        throw new AppException(
          PublicErrorMessages.TOO_MANY_ATTEMPTS,
          HttpStatus.TOO_MANY_REQUESTS,
          ErrorCode.OTP_MAX_ATTEMPTS,
        );
      }

      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.OTP_INVALID,
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.emailOtpCode.update({
        where: { id: latestOtp.id },
        data: { consumedAt: now },
      });

      await tx.emailOtpCode.updateMany({
        where: {
          userId: user.id,
          purpose: OtpPurpose.EMAIL_VERIFICATION,
          id: { not: latestOtp.id },
          consumedAt: null,
          invalidatedAt: null,
        },
        data: { invalidatedAt: now },
      });

      await tx.user.update({
        where: { id: user.id },
        data: {
          isEmailVerified: true,
          emailVerifiedAt: now,
          status:
            user.status === UserStatus.DISABLED
              ? UserStatus.DISABLED
              : UserStatus.ACTIVE,
        },
      });
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId: user.id,
      action: 'AUTH_EMAIL_VERIFIED',
      targetType: 'User',
      targetId: user.id,
      ipAddress: meta.ipAddress,
    });

    return { verified: true };
  }

  async resendOtp(dto: ResendOtpDto): Promise<{ sent: boolean }> {
    const normalizedEmail = this.normalizeEmail(dto.email);
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user || user.isEmailVerified || user.status === UserStatus.DISABLED) {
      return { sent: true };
    }

    const latestOtp = await this.prisma.emailOtpCode.findFirst({
      where: {
        userId: user.id,
        purpose: OtpPurpose.EMAIL_VERIFICATION,
      },
      orderBy: { createdAt: 'desc' },
    });

    const now = new Date();
    if (latestOtp) {
      const elapsedSeconds =
        (now.getTime() - latestOtp.createdAt.getTime()) / 1000;
      if (elapsedSeconds < this.otpResendCooldownSeconds) {
        throw new AppException(
          PublicErrorMessages.TOO_MANY_ATTEMPTS,
          HttpStatus.TOO_MANY_REQUESTS,
          ErrorCode.OTP_RESEND_COOLDOWN,
        );
      }
    }

    const otpCode = generateNumericOtp(6);
    const otpHash = hashWithHmac(otpCode, this.tokenHmacSecret);
    const expiresAt = new Date(now.getTime() + this.otpTtlMinutes * 60 * 1000);

    await this.prisma.$transaction(async (tx) => {
      await tx.emailOtpCode.updateMany({
        where: {
          userId: user.id,
          purpose: OtpPurpose.EMAIL_VERIFICATION,
          consumedAt: null,
          invalidatedAt: null,
        },
        data: { invalidatedAt: now },
      });

      await tx.emailOtpCode.create({
        data: {
          userId: user.id,
          codeHash: otpHash,
          purpose: OtpPurpose.EMAIL_VERIFICATION,
          maxAttempts: this.otpMaxAttempts,
          expiresAt,
        },
      });
    });

    await this.mailService.sendVerificationOtp(
      user.email,
      user.firstName,
      otpCode,
      this.otpTtlMinutes,
    );

    return { sent: true };
  }

  async login(
    dto: LoginDto,
    meta: { requestId?: string; ipAddress?: string },
  ): Promise<AuthTokenResponse> {
    return this.authenticateUser(dto, meta, 'member');
  }

  async adminLogin(
    dto: LoginDto,
    meta: { requestId?: string; ipAddress?: string },
  ): Promise<AuthTokenResponse> {
    return this.authenticateUser(
      {
        ...dto,
        deviceType: dto.deviceType ?? DeviceType.WEB,
      },
      meta,
      'admin',
    );
  }

  private async authenticateUser(
    dto: LoginDto,
    meta: { requestId?: string; ipAddress?: string },
    scope: 'member' | 'admin',
  ): Promise<AuthTokenResponse> {
    const normalizedEmail = this.normalizeEmail(dto.email);
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    const now = new Date();

    if (user?.lockedUntil && user.lockedUntil > now) {
      throw new AppException(
        PublicErrorMessages.TOO_MANY_ATTEMPTS,
        HttpStatus.TOO_MANY_REQUESTS,
        ErrorCode.ACCOUNT_LOCKED,
      );
    }

    const hashToVerify = user
      ? user.passwordHash
      : await this.dummyArgon2HashPromise;
    let passwordMatches = false;
    try {
      passwordMatches = await argon2.verify(hashToVerify, dto.password);
    } catch {
      passwordMatches = false;
    }

    if (!user || !passwordMatches) {
      if (user) {
        const nextFailed = user.failedLoginAttempts + 1;
        const shouldLock = nextFailed >= this.loginMaxAttempts;
        await this.prisma.user.update({
          where: { id: user.id },
          data: {
            failedLoginAttempts: nextFailed,
            lockedUntil: shouldLock
              ? new Date(now.getTime() + this.loginLockMinutes * 60 * 1000)
              : null,
          },
        });
      }

      if (scope === 'admin') {
        await this.auditLogService.record({
          requestId: meta.requestId,
          actorUserId: user?.id ?? null,
          action: 'AUTH_ADMIN_LOGIN_FAILED',
          targetType: 'User',
          targetId: user?.id ?? null,
          ipAddress: meta.ipAddress,
        });
      }

      throw new AppException(
        PublicErrorMessages.INVALID_CREDENTIALS,
        HttpStatus.UNAUTHORIZED,
        ErrorCode.INVALID_CREDENTIALS,
      );
    }

    if (scope === 'admin' && !user.isSuperAdmin) {
      await this.auditLogService.record({
        requestId: meta.requestId,
        actorUserId: user.id,
        action: 'AUTH_ADMIN_LOGIN_DENIED',
        targetType: 'User',
        targetId: user.id,
        ipAddress: meta.ipAddress,
      });

      throw new AppException(
        PublicErrorMessages.INVALID_CREDENTIALS,
        HttpStatus.UNAUTHORIZED,
        ErrorCode.INVALID_CREDENTIALS,
      );
    }

    if (scope === 'member' && user.isSuperAdmin) {
      await this.auditLogService.record({
        requestId: meta.requestId,
        actorUserId: user.id,
        action: 'AUTH_MEMBER_LOGIN_REJECTED_FOR_ADMIN',
        targetType: 'User',
        targetId: user.id,
        ipAddress: meta.ipAddress,
      });

      throw new AppException(
        PublicErrorMessages.INVALID_CREDENTIALS,
        HttpStatus.UNAUTHORIZED,
        ErrorCode.INVALID_CREDENTIALS,
      );
    }

    if (!user.isEmailVerified || user.status === UserStatus.PENDING_VERIFICATION) {
      throw new AppException(
        PublicErrorMessages.EMAIL_NOT_VERIFIED,
        HttpStatus.FORBIDDEN,
        ErrorCode.EMAIL_NOT_VERIFIED,
      );
    }

    if (user.status === UserStatus.DISABLED) {
      throw new AppException(
        PublicErrorMessages.SESSION_INVALID,
        HttpStatus.UNAUTHORIZED,
        ErrorCode.ACCOUNT_DISABLED,
      );
    }

    const refreshToken = generateOpaqueToken(48);
    const refreshTokenHash = hashWithHmac(refreshToken, this.tokenHmacSecret);
    const familyId = generateUuid();
    const expiresAt = new Date(
      now.getTime() + this.refreshTokenTtlDays * 24 * 60 * 60 * 1000,
    );

    const session = await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: 0,
          lockedUntil: null,
          lastLoginAt: now,
        },
      });

      const createdSession = await tx.session.create({
        data: {
          userId: user.id,
          familyId,
          refreshTokenHash,
          deviceType: dto.deviceType ?? DeviceType.UNKNOWN,
          deviceInfo: dto.deviceInfo?.trim() ?? null,
          ipAddress: meta.ipAddress ?? null,
          status: SessionStatus.ACTIVE,
          lastActivityAt: now,
          expiresAt,
        },
      });

      await tx.refreshTokenRecord.create({
        data: {
          sessionId: createdSession.id,
          familyId,
          tokenHash: refreshTokenHash,
          status: RefreshTokenStatus.ACTIVE,
          expiresAt,
        },
      });

      return createdSession;
    });

    const accessToken = await this.signAccessToken(user, session.id);

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId: user.id,
      action: scope === 'admin' ? 'AUTH_ADMIN_LOGIN' : 'AUTH_LOGIN',
      targetType: 'Session',
      targetId: session.id,
      ipAddress: meta.ipAddress,
      metadata: { deviceType: session.deviceType, scope },
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: this.jwtAccessExpiresIn,
      sessionId: session.id,
      user: this.sanitizeUser(user),
    };
  }

  async refreshTokens(
    dto: RefreshTokenDto,
    meta: { requestId?: string; ipAddress?: string },
  ): Promise<AuthTokenResponse> {
    if (!dto.refreshToken?.trim()) {
      throw new AppException(
        PublicErrorMessages.SESSION_INVALID,
        HttpStatus.UNAUTHORIZED,
        ErrorCode.SESSION_INVALID,
      );
    }

    const incomingHash = hashWithHmac(
      dto.refreshToken.trim(),
      this.tokenHmacSecret,
    );
    const now = new Date();

    const tokenRecord = await this.prisma.refreshTokenRecord.findUnique({
      where: { tokenHash: incomingHash },
      include: {
        session: {
          include: {
            user: true,
          },
        },
      },
    });

    if (!tokenRecord) {
      throw new AppException(
        PublicErrorMessages.SESSION_INVALID,
        HttpStatus.UNAUTHORIZED,
        ErrorCode.SESSION_INVALID,
      );
    }

    if (
      tokenRecord.status !== RefreshTokenStatus.ACTIVE ||
      tokenRecord.session.status === SessionStatus.COMPROMISED
    ) {
      await this.revokeTokenFamily(
        tokenRecord.familyId,
        tokenRecord.session.userId,
        'REFRESH_TOKEN_REUSE_DETECTED',
        meta,
      );
      throw new AppException(
        PublicErrorMessages.SESSION_INVALID,
        HttpStatus.UNAUTHORIZED,
        ErrorCode.REFRESH_TOKEN_REUSED,
      );
    }

    const session = tokenRecord.session;
    const user = session.user;

    if (session.status !== SessionStatus.ACTIVE) {
      throw new AppException(
        PublicErrorMessages.SESSION_INVALID,
        HttpStatus.UNAUTHORIZED,
        ErrorCode.TOKEN_REVOKED,
      );
    }

    if (session.expiresAt <= now || tokenRecord.expiresAt <= now) {
      await this.prisma.session.update({
        where: { id: session.id },
        data: { status: SessionStatus.EXPIRED },
      });
      throw new AppException(
        PublicErrorMessages.SESSION_INVALID,
        HttpStatus.UNAUTHORIZED,
        ErrorCode.REFRESH_TOKEN_EXPIRED,
      );
    }

    if (user.status !== UserStatus.ACTIVE || !user.isEmailVerified) {
      await this.revokeSessionInternal(session.id, 'ACCOUNT_INACTIVE');
      throw new AppException(
        PublicErrorMessages.SESSION_INVALID,
        HttpStatus.UNAUTHORIZED,
        ErrorCode.ACCOUNT_DISABLED,
      );
    }

    const newRefreshToken = generateOpaqueToken(48);
    const newRefreshTokenHash = hashWithHmac(
      newRefreshToken,
      this.tokenHmacSecret,
    );

    const rotated = await this.prisma.$transaction(async (tx) => {
      const claim = await tx.refreshTokenRecord.updateMany({
        where: {
          id: tokenRecord.id,
          status: RefreshTokenStatus.ACTIVE,
        },
        data: {
          status: RefreshTokenStatus.USED,
          usedAt: now,
        },
      });

      if (claim.count !== 1) {
        return false;
      }

      await tx.refreshTokenRecord.create({
        data: {
          sessionId: session.id,
          familyId: session.familyId,
          tokenHash: newRefreshTokenHash,
          status: RefreshTokenStatus.ACTIVE,
          expiresAt: session.expiresAt,
        },
      });

      await tx.session.update({
        where: { id: session.id },
        data: {
          refreshTokenHash: newRefreshTokenHash,
          lastActivityAt: now,
          ipAddress: meta.ipAddress ?? session.ipAddress,
        },
      });

      return true;
    });

    if (!rotated) {
      await this.revokeTokenFamily(
        session.familyId,
        user.id,
        'REFRESH_TOKEN_CONCURRENT_REUSE',
        meta,
      );
      throw new AppException(
        PublicErrorMessages.SESSION_INVALID,
        HttpStatus.UNAUTHORIZED,
        ErrorCode.REFRESH_TOKEN_REUSED,
      );
    }

    const accessToken = await this.signAccessToken(user, session.id);

    return {
      accessToken,
      refreshToken: newRefreshToken,
      expiresIn: this.jwtAccessExpiresIn,
      sessionId: session.id,
      user: this.sanitizeUser(user),
    };
  }

  async getActiveSessions(userId: string, currentSessionId: string) {
    const now = new Date();
    const sessions = await this.prisma.session.findMany({
      where: {
        userId,
        status: SessionStatus.ACTIVE,
        expiresAt: { gt: now },
      },
      orderBy: { lastActivityAt: 'desc' },
      select: {
        id: true,
        deviceType: true,
        deviceInfo: true,
        ipAddress: true,
        status: true,
        lastActivityAt: true,
        expiresAt: true,
        createdAt: true,
      },
    });

    return sessions.map((session) => ({
      ...session,
      isCurrent: session.id === currentSessionId,
    }));
  }

  async logoutCurrentSession(
    userId: string,
    sessionId: string,
    meta: { requestId?: string; ipAddress?: string },
  ): Promise<{ revoked: boolean }> {
    await this.revokeSessionInternal(sessionId, 'USER_LOGOUT');

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId: userId,
      action: 'AUTH_LOGOUT',
      targetType: 'Session',
      targetId: sessionId,
      ipAddress: meta.ipAddress,
    });

    return { revoked: true };
  }

  async revokeSpecificSession(
    userId: string,
    targetSessionId: string,
    meta: { requestId?: string; ipAddress?: string },
  ): Promise<{ revoked: boolean }> {
    const session = await this.prisma.session.findFirst({
      where: { id: targetSessionId, userId },
      select: { id: true },
    });

    if (!session) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    await this.revokeSessionInternal(session.id, 'USER_REVOKED_SESSION');

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId: userId,
      action: 'AUTH_SESSION_REVOKED',
      targetType: 'Session',
      targetId: session.id,
      ipAddress: meta.ipAddress,
    });

    return { revoked: true };
  }

  async logoutAllSessions(
    userId: string,
    meta: { requestId?: string; ipAddress?: string },
  ): Promise<{ revokedCount: number }> {
    const now = new Date();
    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.session.updateMany({
        where: { userId, status: SessionStatus.ACTIVE },
        data: {
          status: SessionStatus.REVOKED,
          revokedReason: 'USER_LOGOUT_ALL',
          revokedAt: now,
        },
      });

      await tx.refreshTokenRecord.updateMany({
        where: {
          session: { userId },
          status: RefreshTokenStatus.ACTIVE,
        },
        data: {
          status: RefreshTokenStatus.REVOKED,
          revokedAt: now,
        },
      });

      return updated.count;
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId: userId,
      action: 'AUTH_LOGOUT_ALL',
      targetType: 'User',
      targetId: userId,
      ipAddress: meta.ipAddress,
      metadata: { revokedCount: result },
    });

    return { revokedCount: result };
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<{ sent: boolean }> {
    const normalizedEmail = this.normalizeEmail(dto.email);
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user || user.status === UserStatus.DISABLED) {
      return { sent: true };
    }

    const rawToken = generateOpaqueToken(32);
    const tokenHash = hashWithHmac(rawToken, this.tokenHmacSecret);
    const now = new Date();
    const expiresAt = new Date(
      now.getTime() + this.passwordResetTtlMinutes * 60 * 1000,
    );

    await this.prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({
        where: {
          userId: user.id,
          consumedAt: null,
          invalidatedAt: null,
        },
        data: { invalidatedAt: now },
      });

      await tx.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });
    });

    await this.mailService.sendPasswordReset(
      user.email,
      user.firstName,
      rawToken,
      this.passwordResetTtlMinutes,
    );

    return { sent: true };
  }

  async verifyResetToken(
    dto: VerifyResetTokenDto,
  ): Promise<{ valid: boolean }> {
    const tokenHash = hashWithHmac(dto.token.trim(), this.tokenHmacSecret);
    const now = new Date();

    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        expiresAt: true,
        consumedAt: true,
        invalidatedAt: true,
      },
    });

    if (
      !record ||
      record.consumedAt !== null ||
      record.invalidatedAt !== null ||
      record.expiresAt <= now
    ) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.PASSWORD_RESET_TOKEN_INVALID,
      );
    }

    return { valid: true };
  }

  async resetPassword(
    dto: ResetPasswordDto,
    meta: { requestId?: string; ipAddress?: string },
  ): Promise<{ reset: boolean }> {
    const tokenHash = hashWithHmac(dto.token.trim(), this.tokenHmacSecret);
    const now = new Date();

    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !record ||
      record.consumedAt !== null ||
      record.invalidatedAt !== null ||
      record.expiresAt <= now ||
      record.user.status === UserStatus.DISABLED
    ) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.PASSWORD_RESET_TOKEN_INVALID,
      );
    }

    const newPasswordHash = await argon2.hash(dto.newPassword, {
      type: argon2.argon2id,
    });

    await this.prisma.$transaction(async (tx) => {
      const claim = await tx.passwordResetToken.updateMany({
        where: {
          id: record.id,
          consumedAt: null,
          invalidatedAt: null,
          expiresAt: { gt: now },
        },
        data: { consumedAt: now },
      });

      if (claim.count !== 1) {
        throw new AppException(
          PublicErrorMessages.INVALID_REQUEST_DATA,
          HttpStatus.BAD_REQUEST,
          ErrorCode.PASSWORD_RESET_TOKEN_INVALID,
        );
      }

      await tx.user.update({
        where: { id: record.userId },
        data: {
          passwordHash: newPasswordHash,
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      });

      await tx.session.updateMany({
        where: { userId: record.userId, status: SessionStatus.ACTIVE },
        data: {
          status: SessionStatus.REVOKED,
          revokedReason: 'PASSWORD_RESET',
          revokedAt: now,
        },
      });

      await tx.refreshTokenRecord.updateMany({
        where: {
          session: { userId: record.userId },
          status: RefreshTokenStatus.ACTIVE,
        },
        data: {
          status: RefreshTokenStatus.REVOKED,
          revokedAt: now,
        },
      });
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId: record.userId,
      action: 'AUTH_PASSWORD_RESET',
      targetType: 'User',
      targetId: record.userId,
      ipAddress: meta.ipAddress,
    });

    return { reset: true };
  }

  private async signAccessToken(user: User, sessionId: string): Promise<string> {
    return this.jwtService.signAsync(
      {
        sub: user.id,
        sid: sessionId,
        email: user.email,
        isSuperAdmin: user.isSuperAdmin,
        type: 'access',
      },
      {
        secret: this.jwtAccessSecret,
        expiresIn: this.jwtAccessExpiresIn as JwtSignOptions['expiresIn'],
      },
    );
  }

  private async revokeSessionInternal(
    sessionId: string,
    reason: string,
  ): Promise<void> {
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.session.updateMany({
        where: { id: sessionId, status: SessionStatus.ACTIVE },
        data: {
          status: SessionStatus.REVOKED,
          revokedReason: reason,
          revokedAt: now,
        },
      });

      await tx.refreshTokenRecord.updateMany({
        where: { sessionId, status: RefreshTokenStatus.ACTIVE },
        data: {
          status: RefreshTokenStatus.REVOKED,
          revokedAt: now,
        },
      });
    });
  }

  private async revokeTokenFamily(
    familyId: string,
    userId: string,
    reason: string,
    meta: { requestId?: string; ipAddress?: string },
  ): Promise<void> {
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.session.updateMany({
        where: { familyId },
        data: {
          status: SessionStatus.COMPROMISED,
          revokedReason: reason,
          revokedAt: now,
        },
      });

      await tx.refreshTokenRecord.updateMany({
        where: { familyId, status: RefreshTokenStatus.ACTIVE },
        data: {
          status: RefreshTokenStatus.REVOKED,
          revokedAt: now,
        },
      });
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId: userId,
      action: 'AUTH_REFRESH_TOKEN_REUSE_DETECTED',
      targetType: 'SessionFamily',
      targetId: familyId,
      ipAddress: meta.ipAddress,
      metadata: { reason },
    });
  }

  private sanitizeUser(user: User) {
    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phone: user.phone,
      gender: user.gender,
      isEmailVerified: user.isEmailVerified,
      isSuperAdmin: user.isSuperAdmin,
      profilePhotoFileId: user.profilePhotoFileId,
    };
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }
}
