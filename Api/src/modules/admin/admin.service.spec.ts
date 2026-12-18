import { MembershipStatus, UserStatus } from '@prisma/client';
import { ErrorCode } from '../../common/constants/error-codes';
import { AuditLogService } from '../../common/services/audit-log.service';
import { PrismaService } from '../../database/prisma.service';
import { AdminService } from './admin.service';

describe('AdminService', () => {
  let service: AdminService;
  let prisma: any;
  let auditLogService: jest.Mocked<AuditLogService>;

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      choir: { findUnique: jest.fn() },
      choirProfile: { findFirst: jest.fn() },
      storedFile: { findUnique: jest.fn() },
      session: { updateMany: jest.fn() },
      refreshTokenRecord: { updateMany: jest.fn() },
      choirMembership: {
        updateMany: jest.fn(),
        upsert: jest.fn(),
      },
      $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
        cb(prisma),
      ),
    };

    auditLogService = {
      record: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<AuditLogService>;

    service = new AdminService(prisma as PrismaService, auditLogService);
  });

  it("empêche l'administrateur général de supprimer son propre compte", async () => {
    await expect(
      service.permanentlyDeleteUser('admin-1', 'admin-1', {}),
    ).rejects.toMatchObject({ errorCode: ErrorCode.FORBIDDEN });
  });

  it('anonymise les appartenances pour préserver les historiques lors de la suppression définitive', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-2',
      isSuperAdmin: false,
    });

    const result = await service.permanentlyDeleteUser('user-2', 'admin-1', {});

    expect(result.deleted).toBe(true);
    expect(prisma.choirMembership.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user-2' },
      data: {
        userId: null,
        memberNameSnapshot: 'Ancien membre (compte supprimé)',
        bio: null,
        status: MembershipStatus.LEFT,
      },
    });
    expect(prisma.user.delete).toHaveBeenCalledWith({
      where: { id: 'user-2' },
    });
  });

  it("révoque les sessions actives lors de la désactivation d'un compte", async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-2',
      isSuperAdmin: false,
    });
    prisma.user.update.mockResolvedValue({
      id: 'user-2',
      status: UserStatus.DISABLED,
    });

    await service.updateUserStatus(
      'user-2',
      'admin-1',
      { status: UserStatus.DISABLED },
      {},
    );

    expect(prisma.session.updateMany).toHaveBeenCalled();
    expect(prisma.refreshTokenRecord.updateMany).toHaveBeenCalled();
  });

  it("permet à l'Admin principal de compléter un profil utilisateur et d'assigner rôle + profil dans une chorale", async () => {
    prisma.choir.findUnique.mockResolvedValue({ id: 'choir-1' });
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-2',
      firstName: 'Marie',
      lastName: 'Koffi',
    });
    prisma.choirProfile.findFirst.mockResolvedValue({
      id: 'prof-1',
      baseRole: 'CONDUCTOR',
    });
    prisma.choirMembership.upsert.mockImplementation(({ create }: any) => ({
      id: 'mem-2',
      ...create,
    }));

    const membership = await service.upsertChoirMembership(
      'choir-1',
      'admin-1',
      {
        userId: 'user-2',
        profileId: 'prof-1',
        voicePart: 'Alto',
      },
      {},
    );

    expect(membership.role).toBe('CONDUCTOR');
    expect(membership.profileId).toBe('prof-1');
    expect(membership.voicePart).toBe('Alto');
  });
});
