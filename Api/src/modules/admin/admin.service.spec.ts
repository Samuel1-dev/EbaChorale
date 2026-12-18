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
      session: { updateMany: jest.fn() },
      refreshTokenRecord: { updateMany: jest.fn() },
      choirMembership: { updateMany: jest.fn() },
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
});
