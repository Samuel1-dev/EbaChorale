import { HttpStatus } from '@nestjs/common';
import { ChoirRole, MembershipStatus } from '@prisma/client';
import { ErrorCode } from '../../common/constants/error-codes';
import { AppException } from '../../common/exceptions/app.exception';
import { AuditLogService } from '../../common/services/audit-log.service';
import { PrismaService } from '../../database/prisma.service';
import { MembershipsService } from './memberships.service';

describe('MembershipsService', () => {
  let service: MembershipsService;
  let prisma: any;
  let auditLogService: jest.Mocked<AuditLogService>;

  beforeEach(() => {
    prisma = {
      choir: { findUnique: jest.fn() },
      user: { findUnique: jest.fn() },
      choirMembership: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
      $transaction: jest.fn(),
    };

    auditLogService = {
      record: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<AuditLogService>;

    service = new MembershipsService(
      prisma as PrismaService,
      auditLogService,
    );
  });

  it('crée toujours une demande avec rôle MEMBER et statut PENDING', async () => {
    prisma.choir.findUnique.mockResolvedValue({ id: 'choir-1', isActive: true });
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      firstName: 'Marie',
      lastName: 'Koffi',
    });
    prisma.choirMembership.findUnique.mockResolvedValue(null);
    prisma.choirMembership.create.mockImplementation(({ data }: any) => ({
      id: 'mem-1',
      ...data,
    }));

    const res = await service.requestMembership(
      'choir-1',
      'user-1',
      { voicePart: 'Soprano' },
      {},
    );

    expect(res.role).toBe(ChoirRole.MEMBER);
    expect(res.status).toBe(MembershipStatus.PENDING);
  });

  it("empêche un utilisateur de modifier son propre rôle dans la chorale", async () => {
    prisma.choirMembership.findFirst.mockResolvedValue({
      id: 'mem-1',
      choirId: 'choir-1',
      userId: 'user-1',
      role: ChoirRole.MEMBER,
      status: MembershipStatus.ACTIVE,
    });

    await expect(
      service.assignRole(
        'choir-1',
        'mem-1',
        'user-1',
        false,
        { role: ChoirRole.PRESIDENT },
        {},
      ),
    ).rejects.toMatchObject({ errorCode: ErrorCode.FORBIDDEN });
  });

  it("empêche d'approuver une demande appartenant à une autre chorale", async () => {
    prisma.choirMembership.findFirst.mockResolvedValue(null);

    try {
      await service.approveMembership('choir-1', 'mem-other-choir', 'pres-1', {}, {});
      throw new Error('Should have failed');
    } catch (err) {
      expect(err).toBeInstanceOf(AppException);
      expect((err as AppException).getStatus()).toBe(HttpStatus.NOT_FOUND);
    }
  });
});
