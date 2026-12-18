import { ExecutionContext, HttpStatus } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ChoirRole, MembershipStatus } from '@prisma/client';
import { ErrorCode } from '../constants/error-codes';
import { ChoirPermission } from '../constants/permissions';
import { AppException } from '../exceptions/app.exception';
import { PrismaService } from '../../database/prisma.service';
import { ChoirMembershipGuard } from './choir-membership.guard';

describe('ChoirMembershipGuard', () => {
  let guard: ChoirMembershipGuard;
  let reflector: jest.Mocked<Reflector>;
  let prisma: {
    choir: { findUnique: jest.Mock };
    choirMembership: { findUnique: jest.Mock };
    choirRolePermission: { findMany: jest.Mock };
    choirProfilePermission: { findMany: jest.Mock };
    membershipPermissionOverride: { findMany: jest.Mock };
  };

  const choirAId = '11111111-1111-4111-8111-111111111111';
  const choirBId = '22222222-2222-4222-8222-222222222222';
  const userId = '33333333-3333-4333-8333-333333333333';

  beforeEach(() => {
    reflector = {
      getAllAndOverride: jest.fn(),
    } as unknown as jest.Mocked<Reflector>;

    prisma = {
      choir: { findUnique: jest.fn() },
      choirMembership: { findUnique: jest.fn() },
      choirRolePermission: { findMany: jest.fn() },
      choirProfilePermission: { findMany: jest.fn().mockResolvedValue([]) },
      membershipPermissionOverride: { findMany: jest.fn().mockResolvedValue([]) },
    };

    guard = new ChoirMembershipGuard(
      reflector,
      prisma as unknown as PrismaService,
    );
  });

  function createContext(
    choirId: string,
    user: { userId: string; sessionId: string; email: string; isSuperAdmin: boolean },
  ): { ctx: ExecutionContext; req: Record<string, unknown> } {
    const req: Record<string, unknown> = {
      params: { choirId },
      user,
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

  it("refuse l'accès à une chorale sans appartenance active", async () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    prisma.choir.findUnique.mockResolvedValue({ id: choirBId, isActive: true });
    prisma.choirMembership.findUnique.mockResolvedValue(null);

    const { ctx } = createContext(choirBId, {
      userId,
      sessionId: 'sess-1',
      email: 'member@test.local',
      isSuperAdmin: false,
    });

    await expect(guard.canActivate(ctx)).rejects.toMatchObject({
      errorCode: ErrorCode.CHOIR_MEMBERSHIP_REQUIRED,
    });
  });

  it("refuse l'accès si l'appartenance est PENDING", async () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    prisma.choir.findUnique.mockResolvedValue({ id: choirAId, isActive: true });
    prisma.choirMembership.findUnique.mockResolvedValue({
      id: 'mem-1',
      userId,
      choirId: choirAId,
      role: ChoirRole.MEMBER,
      status: MembershipStatus.PENDING,
    });

    const { ctx } = createContext(choirAId, {
      userId,
      sessionId: 'sess-1',
      email: 'member@test.local',
      isSuperAdmin: false,
    });

    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(AppException);
  });

  it("refuse l'accès (403) si la permission requise manque au rôle MEMBER", async () => {
    reflector.getAllAndOverride
      .mockReturnValueOnce('choirId')
      .mockReturnValueOnce(undefined)
      .mockReturnValueOnce([ChoirPermission.MEMBERSHIP_MANAGE]);

    prisma.choir.findUnique.mockResolvedValue({ id: choirAId, isActive: true });
    prisma.choirMembership.findUnique.mockResolvedValue({
      id: 'mem-1',
      userId,
      choirId: choirAId,
      role: ChoirRole.MEMBER,
      status: MembershipStatus.ACTIVE,
    });
    prisma.choirRolePermission.findMany.mockResolvedValue([]);

    const { ctx } = createContext(choirAId, {
      userId,
      sessionId: 'sess-1',
      email: 'member@test.local',
      isSuperAdmin: false,
    });

    await expect(guard.canActivate(ctx)).rejects.toMatchObject({
      errorCode: ErrorCode.CHOIR_PERMISSION_DENIED,
    });
  });

  it('autorise le Président et injecte choirContext', async () => {
    reflector.getAllAndOverride
      .mockReturnValueOnce('choirId')
      .mockReturnValueOnce([ChoirRole.PRESIDENT])
      .mockReturnValueOnce([ChoirPermission.MEMBERSHIP_MANAGE]);

    prisma.choir.findUnique.mockResolvedValue({ id: choirAId, isActive: true });
    prisma.choirMembership.findUnique.mockResolvedValue({
      id: 'mem-1',
      userId,
      choirId: choirAId,
      role: ChoirRole.PRESIDENT,
      status: MembershipStatus.ACTIVE,
    });
    prisma.choirRolePermission.findMany.mockResolvedValue([]);

    const { ctx, req } = createContext(choirAId, {
      userId,
      sessionId: 'sess-1',
      email: 'pres@test.local',
      isSuperAdmin: false,
    });

    const allowed = await guard.canActivate(ctx);
    expect(allowed).toBe(true);
    expect(req.choirContext).toMatchObject({
      choirId: choirAId,
      role: ChoirRole.PRESIDENT,
      isSuperAdminBypass: false,
    });
  });

  it('rejette un identifiant de chorale non UUID avec HTTP 400', async () => {
    reflector.getAllAndOverride.mockReturnValue('choirId');
    const { ctx } = createContext('not-a-uuid', {
      userId,
      sessionId: 'sess-1',
      email: 'pres@test.local',
      isSuperAdmin: false,
    });

    expect.assertions(2);
    try {
      await guard.canActivate(ctx);
    } catch (err) {
      expect(err).toBeInstanceOf(AppException);
      expect((err as AppException).getStatus()).toBe(HttpStatus.BAD_REQUEST);
    }
  });

  it('applique les permissions du profil personnalisé et les surcharges individuelles du membre', async () => {
    reflector.getAllAndOverride
      .mockReturnValueOnce('choirId')
      .mockReturnValueOnce(undefined)
      .mockReturnValueOnce([ChoirPermission.SONG_WRITE]);

    prisma.choir.findUnique.mockResolvedValue({ id: choirAId, isActive: true });
    prisma.choirMembership.findUnique.mockResolvedValue({
      id: 'mem-1',
      userId,
      choirId: choirAId,
      role: ChoirRole.MEMBER,
      profileId: 'prof-1',
      status: MembershipStatus.ACTIVE,
    });
    prisma.choirProfilePermission.findMany.mockResolvedValue([
      { permission: ChoirPermission.CHOIR_READ, isGranted: true },
    ]);
    prisma.membershipPermissionOverride.findMany.mockResolvedValue([
      { permission: ChoirPermission.SONG_WRITE, isGranted: true },
    ]);

    const { ctx, req } = createContext(choirAId, {
      userId,
      sessionId: 'sess-1',
      email: 'member@test.local',
      isSuperAdmin: false,
    });

    const allowed = await guard.canActivate(ctx);
    expect(allowed).toBe(true);
    expect((req.choirContext as { permissions: string[] }).permissions).toContain(
      ChoirPermission.SONG_WRITE,
    );
  });
});
