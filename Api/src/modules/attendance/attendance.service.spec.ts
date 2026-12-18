import {
  AbsenceCode,
  AbsenceDeclarationStatus,
  AttendanceStatus,
} from '@prisma/client';
import { AuditLogService } from '../../common/services/audit-log.service';
import { PrismaService } from '../../database/prisma.service';
import { AttendanceService } from './attendance.service';

describe('AttendanceService', () => {
  let service: AttendanceService;
  let prisma: any;
  let auditLogService: jest.Mocked<AuditLogService>;

  beforeEach(() => {
    prisma = {
      rehearsal: { findFirst: jest.fn() },
      choirMembership: { findMany: jest.fn() },
      absenceDeclaration: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      attendanceRecord: {
        upsert: jest.fn(),
        findMany: jest.fn(),
      },
      absenceDecisionHistory: {
        create: jest.fn(),
        findMany: jest.fn(),
      },
      $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
        cb(prisma),
      ),
    };

    auditLogService = {
      record: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<AuditLogService>;

    service = new AttendanceService(
      prisma as PrismaService,
      auditLogService,
    );
  });

  it("marque une absence non déclarée avec le code SA et non justifiée", async () => {
    prisma.rehearsal.findFirst.mockResolvedValue({ id: 'reh-1' });
    prisma.choirMembership.findMany.mockResolvedValue([{ id: 'mem-1' }]);
    prisma.absenceDeclaration.findMany.mockResolvedValue([]);
    prisma.attendanceRecord.upsert.mockImplementation(({ create }: any) => create);

    const res = await service.markAttendanceBatch('choir-1', 'reh-1', 'sec-1', {
      records: [{ membershipId: 'mem-1', status: AttendanceStatus.ABSENT }],
    });

    expect(res[0].absenceCode).toBe(AbsenceCode.SA);
    expect(res[0].isJustified).toBe(false);
  });

  it("valide une absence avec MV (justifiée) et enregistre l'historique", async () => {
    prisma.absenceDeclaration.findFirst.mockResolvedValue({
      id: 'decl-1',
      choirId: 'choir-1',
      rehearsalId: 'reh-1',
      membershipId: 'mem-1',
      reason: 'Maladie',
      status: AbsenceDeclarationStatus.PENDING,
      assignedCode: AbsenceCode.SA,
    });
    prisma.absenceDeclaration.update.mockImplementation(({ data }: any) => ({
      id: 'decl-1',
      ...data,
    }));
    prisma.attendanceRecord.upsert.mockResolvedValue({ id: 'att-1' });

    const res = await service.decideDeclaration(
      'choir-1',
      'decl-1',
      'pres-1',
      { decision: 'APPROVED', comment: 'Justificatif accepté' },
      {},
    );

    expect(res.assignedCode).toBe(AbsenceCode.MV);
    expect(prisma.attendanceRecord.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          absenceCode: AbsenceCode.MV,
          isJustified: true,
        }),
      }),
    );
    expect(prisma.absenceDecisionHistory.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          newStatus: AbsenceDeclarationStatus.APPROVED,
          newCode: AbsenceCode.MV,
        }),
      }),
    );
  });

  it('rejette une absence avec MNV (non justifiée)', async () => {
    prisma.absenceDeclaration.findFirst.mockResolvedValue({
      id: 'decl-1',
      choirId: 'choir-1',
      rehearsalId: 'reh-1',
      membershipId: 'mem-1',
      reason: 'Retard personnel',
      status: AbsenceDeclarationStatus.PENDING,
      assignedCode: AbsenceCode.SA,
    });
    prisma.absenceDeclaration.update.mockImplementation(({ data }: any) => ({
      id: 'decl-1',
      ...data,
    }));
    prisma.attendanceRecord.upsert.mockResolvedValue({ id: 'att-1' });

    const res = await service.decideDeclaration(
      'choir-1',
      'decl-1',
      'pres-1',
      { decision: 'REJECTED' },
      {},
    );

    expect(res.assignedCode).toBe(AbsenceCode.MNV);
    expect(prisma.attendanceRecord.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          absenceCode: AbsenceCode.MNV,
          isJustified: false,
        }),
      }),
    );
  });
});
