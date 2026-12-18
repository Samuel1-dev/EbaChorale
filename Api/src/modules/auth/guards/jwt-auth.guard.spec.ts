import { ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { SessionStatus, UserStatus } from '@prisma/client';
import { ErrorCode } from '../../../common/constants/error-codes';
import { PrismaService } from '../../../database/prisma.service';
import { JwtAuthGuard } from './jwt-auth.guard';

describe('JwtAuthGuard', () => {
  let guard: JwtAuthGuard;
  let reflector: jest.Mocked<Reflector>;
  let jwtService: JwtService;
  let prisma: { session: { findUnique: jest.Mock; update: jest.Mock } };
  const secret = 'test-jwt-secret-at-least-32-characters-long';

  beforeEach(() => {
    reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(false),
    } as unknown as jest.Mocked<Reflector>;

    jwtService = new JwtService({});
    const configService = {
      get: jest.fn(() => secret),
    } as unknown as ConfigService;

    prisma = {
      session: {
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue(undefined),
      },
    };

    guard = new JwtAuthGuard(
      reflector,
      jwtService,
      configService,
      prisma as unknown as PrismaService,
    );
  });

  function createCtx(authorization?: string): {
    ctx: ExecutionContext;
    req: Record<string, unknown>;
  } {
    const req: Record<string, unknown> = {
      headers: authorization ? { authorization } : {},
    };
    const ctx = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => req,
      }),
    } as unknown as ExecutionContext;
    return { ctx, req };
  }

  it("retourne ACCESS_TOKEN_EXPIRED (401) si le JWT est valide mais expiré", async () => {
    const expiredToken = await jwtService.signAsync(
      {
        sub: 'user-1',
        sid: 'sess-1',
        email: 'a@b.com',
        isSuperAdmin: false,
        type: 'access',
      },
      { secret, expiresIn: '-10s' },
    );

    const { ctx } = createCtx(`Bearer ${expiredToken}`);

    await expect(guard.canActivate(ctx)).rejects.toMatchObject({
      errorCode: ErrorCode.ACCESS_TOKEN_EXPIRED,
    });
  });

  it("retourne SESSION_INVALID (401) si le JWT est actif mais la session est révoquée", async () => {
    const token = await jwtService.signAsync(
      {
        sub: 'user-1',
        sid: 'sess-1',
        email: 'a@b.com',
        isSuperAdmin: false,
        type: 'access',
      },
      { secret, expiresIn: '15m' },
    );

    prisma.session.findUnique.mockResolvedValue({
      id: 'sess-1',
      userId: 'user-1',
      status: SessionStatus.REVOKED,
      expiresAt: new Date(Date.now() + 60_000),
      lastActivityAt: new Date(),
      user: {
        id: 'user-1',
        email: 'a@b.com',
        isSuperAdmin: false,
        isEmailVerified: true,
        status: UserStatus.ACTIVE,
      },
    });

    const { ctx } = createCtx(`Bearer ${token}`);

    await expect(guard.canActivate(ctx)).rejects.toMatchObject({
      errorCode: ErrorCode.SESSION_INVALID,
    });
  });

  it("retourne ACCOUNT_DISABLED (401) si le compte utilisateur est désactivé", async () => {
    const token = await jwtService.signAsync(
      {
        sub: 'user-1',
        sid: 'sess-1',
        email: 'a@b.com',
        isSuperAdmin: false,
        type: 'access',
      },
      { secret, expiresIn: '15m' },
    );

    prisma.session.findUnique.mockResolvedValue({
      id: 'sess-1',
      userId: 'user-1',
      status: SessionStatus.ACTIVE,
      expiresAt: new Date(Date.now() + 60_000),
      lastActivityAt: new Date(),
      user: {
        id: 'user-1',
        email: 'a@b.com',
        isSuperAdmin: false,
        isEmailVerified: true,
        status: UserStatus.DISABLED,
      },
    });

    const { ctx } = createCtx(`Bearer ${token}`);

    await expect(guard.canActivate(ctx)).rejects.toMatchObject({
      errorCode: ErrorCode.ACCOUNT_DISABLED,
    });
  });

  it("autorise l'accès et injecte request.user quand session et compte sont actifs", async () => {
    const token = await jwtService.signAsync(
      {
        sub: 'user-1',
        sid: 'sess-1',
        email: 'a@b.com',
        isSuperAdmin: false,
        type: 'access',
      },
      { secret, expiresIn: '15m' },
    );

    prisma.session.findUnique.mockResolvedValue({
      id: 'sess-1',
      userId: 'user-1',
      status: SessionStatus.ACTIVE,
      expiresAt: new Date(Date.now() + 60_000),
      lastActivityAt: new Date(),
      user: {
        id: 'user-1',
        email: 'a@b.com',
        isSuperAdmin: false,
        isEmailVerified: true,
        status: UserStatus.ACTIVE,
      },
    });

    const { ctx, req } = createCtx(`Bearer ${token}`);

    const ok = await guard.canActivate(ctx);
    expect(ok).toBe(true);
    expect(req.user).toEqual({
      userId: 'user-1',
      sessionId: 'sess-1',
      email: 'a@b.com',
      isSuperAdmin: false,
    });
  });
});
