import {
  ContributionCampaignStatus,
  ContributionMode,
  MembershipStatus,
  Prisma,
} from '@prisma/client';
import { ErrorCode } from '../../common/constants/error-codes';
import { AuditLogService } from '../../common/services/audit-log.service';
import { PrismaService } from '../../database/prisma.service';
import { ContributionsService } from './contributions.service';

describe('ContributionsService', () => {
  let service: ContributionsService;
  let prisma: any;
  let auditLogService: jest.Mocked<AuditLogService>;

  beforeEach(() => {
    prisma = {
      contributionCampaign: { findFirst: jest.fn(), create: jest.fn() },
      choirMembership: { findFirst: jest.fn() },
      contributionPayment: { findMany: jest.fn(), create: jest.fn() },
      $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
        cb(prisma),
      ),
    };

    auditLogService = {
      record: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<AuditLogService>;

    service = new ContributionsService(
      prisma as PrismaService,
      auditLogService,
    );
  });

  it('refuse un paiement partiel sur une cotisation FIXED_MANDATORY', async () => {
    prisma.contributionCampaign.findFirst.mockResolvedValue({
      id: 'camp-1',
      choirId: 'choir-1',
      mode: ContributionMode.FIXED_MANDATORY,
      expectedAmount: new Prisma.Decimal(10000),
      status: ContributionCampaignStatus.OPEN,
    });
    prisma.choirMembership.findFirst.mockResolvedValue({
      id: 'mem-1',
      choirId: 'choir-1',
      status: MembershipStatus.ACTIVE,
    });
    prisma.contributionPayment.findMany.mockResolvedValue([]);

    await expect(
      service.recordPayment(
        'choir-1',
        'camp-1',
        'treasurer-1',
        { membershipId: 'mem-1', amount: 5000 },
        {},
      ),
    ).rejects.toMatchObject({ errorCode: ErrorCode.BUSINESS_RULE_VIOLATION });
  });

  it('accepte des paiements partiels cumulés sur EXPECTED_PARTIAL_OR_FULL jusqu’au plafond', async () => {
    prisma.contributionCampaign.findFirst.mockResolvedValue({
      id: 'camp-1',
      choirId: 'choir-1',
      mode: ContributionMode.EXPECTED_PARTIAL_OR_FULL,
      expectedAmount: new Prisma.Decimal(10000),
      status: ContributionCampaignStatus.OPEN,
    });
    prisma.choirMembership.findFirst.mockResolvedValue({
      id: 'mem-1',
      choirId: 'choir-1',
      status: MembershipStatus.ACTIVE,
    });
    prisma.contributionPayment.findMany.mockResolvedValue([
      { amount: new Prisma.Decimal(4000) },
    ]);
    prisma.contributionPayment.create.mockImplementation(({ data }: any) => ({
      id: 'pay-2',
      ...data,
    }));

    const payment = await service.recordPayment(
      'choir-1',
      'camp-1',
      'treasurer-1',
      { membershipId: 'mem-1', amount: 6000 },
      {},
    );
    expect(Number(payment.amount)).toBe(6000);
  });
});
