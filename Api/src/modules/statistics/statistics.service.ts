import { Injectable } from '@nestjs/common';
import {
  AbsenceCode,
  AttendanceStatus,
  ContributionCampaignStatus,
  MembershipStatus,
} from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class StatisticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getActivityOverview(choirId: string) {
    const now = new Date();
    const [
      activeMembersCount,
      pendingRequestsCount,
      songsCount,
      repertoiresCount,
      upcomingEventsCount,
      culteProgramsCount,
      rehearsalsCount,
      announcementsCount,
    ] = await this.prisma.$transaction([
      this.prisma.choirMembership.count({
        where: { choirId, status: MembershipStatus.ACTIVE },
      }),
      this.prisma.choirMembership.count({
        where: { choirId, status: MembershipStatus.PENDING },
      }),
      this.prisma.song.count({ where: { choirId } }),
      this.prisma.repertoire.count({ where: { choirId } }),
      this.prisma.event.count({
        where: { choirId, isDeleted: false, startsAt: { gte: now } },
      }),
      this.prisma.culteProgram.count({ where: { choirId } }),
      this.prisma.rehearsal.count({ where: { choirId } }),
      this.prisma.announcement.count({ where: { choirId, isArchived: false } }),
    ]);

    return {
      activeMembersCount,
      pendingRequestsCount,
      songsCount,
      repertoiresCount,
      upcomingEventsCount,
      culteProgramsCount,
      rehearsalsCount,
      announcementsCount,
    };
  }

  async getAttendanceStats(choirId: string) {
    const [totalRecords, presentCount, lateCount, absentCount, justifiedCount, saCount, mnvCount] =
      await this.prisma.$transaction([
        this.prisma.attendanceRecord.count({ where: { choirId } }),
        this.prisma.attendanceRecord.count({
          where: { choirId, status: AttendanceStatus.PRESENT },
        }),
        this.prisma.attendanceRecord.count({
          where: { choirId, status: AttendanceStatus.LATE },
        }),
        this.prisma.attendanceRecord.count({
          where: { choirId, status: AttendanceStatus.ABSENT },
        }),
        this.prisma.attendanceRecord.count({
          where: {
            choirId,
            status: AttendanceStatus.ABSENT,
            isJustified: true,
          },
        }),
        this.prisma.attendanceRecord.count({
          where: {
            choirId,
            status: AttendanceStatus.ABSENT,
            absenceCode: AbsenceCode.SA,
          },
        }),
        this.prisma.attendanceRecord.count({
          where: {
            choirId,
            status: AttendanceStatus.ABSENT,
            absenceCode: AbsenceCode.MNV,
          },
        }),
      ]);

    const attendanceRate =
      totalRecords > 0
        ? Math.round(((presentCount + lateCount) / totalRecords) * 10000) / 100
        : 0;

    return {
      totalRecords,
      presentCount,
      lateCount,
      absentCount,
      justifiedAbsencesCount: justifiedCount,
      unjustifiedAbsencesCount: absentCount - justifiedCount,
      absenceBreakdown: {
        MV: justifiedCount,
        SA: saCount,
        MNV: mnvCount,
      },
      attendanceRatePercent: attendanceRate,
    };
  }

  async getContributionStats(choirId: string) {
    const [campaignsCount, openCampaignsCount, paymentAgg, campaigns] =
      await this.prisma.$transaction([
        this.prisma.contributionCampaign.count({ where: { choirId } }),
        this.prisma.contributionCampaign.count({
          where: { choirId, status: ContributionCampaignStatus.OPEN },
        }),
        this.prisma.contributionPayment.aggregate({
          where: { choirId },
          _sum: { amount: true },
          _count: { _all: true },
        }),
        this.prisma.contributionCampaign.findMany({
          where: { choirId },
          orderBy: { createdAt: 'desc' },
          take: 20,
          select: {
            id: true,
            title: true,
            mode: true,
            status: true,
            currency: true,
            expectedAmount: true,
            payments: {
              select: { amount: true },
            },
          },
        }),
      ]);

    return {
      campaignsCount,
      openCampaignsCount,
      totalPaymentsCount: paymentAgg._count._all,
      totalCollectedAmount: paymentAgg._sum.amount
        ? Number(paymentAgg._sum.amount)
        : 0,
      recentCampaigns: campaigns.map((c) => ({
        id: c.id,
        title: c.title,
        mode: c.mode,
        status: c.status,
        currency: c.currency,
        expectedAmount: c.expectedAmount ? Number(c.expectedAmount) : null,
        collectedAmount: c.payments.reduce(
          (sum, p) => sum + Number(p.amount),
          0,
        ),
        paymentsCount: c.payments.length,
      })),
    };
  }
}
