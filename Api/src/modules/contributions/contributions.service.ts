import { HttpStatus, Injectable } from '@nestjs/common';
import {
  ContributionCampaignStatus,
  ContributionMode,
  MembershipStatus,
  Prisma,
} from '@prisma/client';
import { ErrorCode, PublicErrorMessages } from '../../common/constants/error-codes';
import {
  buildPaginationMeta,
  PaginationQueryDto,
} from '../../common/dto/pagination-query.dto';
import { AppException } from '../../common/exceptions/app.exception';
import { AuditLogService } from '../../common/services/audit-log.service';
import { PrismaService } from '../../database/prisma.service';
import {
  CreateContributionCampaignDto,
  RecordPaymentDto,
  UpdateContributionCampaignDto,
} from './dto/contributions.dto';

@Injectable()
export class ContributionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  async listCampaigns(choirId: string, query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 15;
    const skip = (page - 1) * limit;

    const where: Prisma.ContributionCampaignWhereInput = {
      choirId,
      ...(query.search
        ? { title: { contains: query.search.trim(), mode: 'insensitive' } }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.contributionCampaign.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: { select: { payments: true } },
        },
      }),
      this.prisma.contributionCampaign.count({ where }),
    ]);

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }

  async createCampaign(
    choirId: string,
    userId: string,
    dto: CreateContributionCampaignDto,
  ) {
    if (
      dto.mode !== ContributionMode.FREE_PARTICIPATION &&
      (!dto.expectedAmount || dto.expectedAmount <= 0)
    ) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.BUSINESS_RULE_VIOLATION,
      );
    }

    return this.prisma.contributionCampaign.create({
      data: {
        choirId,
        title: dto.title.trim(),
        description: dto.description?.trim() ?? null,
        mode: dto.mode,
        expectedAmount:
          dto.mode === ContributionMode.FREE_PARTICIPATION
            ? null
            : new Prisma.Decimal(dto.expectedAmount!),
        currency: dto.currency?.trim().toUpperCase() || 'XOF',
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        createdById: userId,
      },
    });
  }

  async updateCampaign(
    choirId: string,
    campaignId: string,
    dto: UpdateContributionCampaignDto,
  ) {
    const existing = await this.prisma.contributionCampaign.findFirst({
      where: { id: campaignId, choirId },
    });

    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    return this.prisma.contributionCampaign.update({
      where: { id: existing.id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() }
          : {}),
        ...(dto.dueDate !== undefined
          ? { dueDate: dto.dueDate ? new Date(dto.dueDate) : null }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
    });
  }

  async recordPayment(
    choirId: string,
    campaignId: string,
    recorderUserId: string,
    dto: RecordPaymentDto,
    meta: { requestId?: string; ipAddress?: string },
  ) {
    const [campaign, membership] = await Promise.all([
      this.prisma.contributionCampaign.findFirst({
        where: { id: campaignId, choirId },
      }),
      this.prisma.choirMembership.findFirst({
        where: {
          id: dto.membershipId,
          choirId,
          status: MembershipStatus.ACTIVE,
        },
      }),
    ]);

    if (!campaign || !membership) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    if (campaign.status !== ContributionCampaignStatus.OPEN) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.BUSINESS_RULE_VIOLATION,
      );
    }

    const payment = await this.prisma.$transaction(async (tx) => {
      const existingPayments = await tx.contributionPayment.findMany({
        where: {
          choirId,
          campaignId: campaign.id,
          membershipId: membership.id,
        },
        select: { amount: true },
      });

      const alreadyPaid = existingPayments.reduce(
        (sum, p) => sum + Number(p.amount),
        0,
      );
      const expected = campaign.expectedAmount
        ? Number(campaign.expectedAmount)
        : null;

      if (campaign.mode === ContributionMode.FIXED_MANDATORY) {
        if (expected === null || dto.amount !== expected || alreadyPaid > 0) {
          throw new AppException(
            PublicErrorMessages.INVALID_REQUEST_DATA,
            HttpStatus.BAD_REQUEST,
            ErrorCode.BUSINESS_RULE_VIOLATION,
          );
        }
      } else if (campaign.mode === ContributionMode.EXPECTED_PARTIAL_OR_FULL) {
        if (expected !== null && alreadyPaid + dto.amount > expected) {
          throw new AppException(
            PublicErrorMessages.INVALID_REQUEST_DATA,
            HttpStatus.BAD_REQUEST,
            ErrorCode.BUSINESS_RULE_VIOLATION,
          );
        }
      }

      return tx.contributionPayment.create({
        data: {
          choirId,
          campaignId: campaign.id,
          membershipId: membership.id,
          amount: new Prisma.Decimal(dto.amount),
          paymentMethod: dto.paymentMethod?.trim() ?? null,
          reference: dto.reference?.trim() ?? null,
          notes: dto.notes?.trim() ?? null,
          recordedById: recorderUserId,
          paidAt: dto.paidAt ? new Date(dto.paidAt) : new Date(),
        },
      });
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId: recorderUserId,
      choirId,
      action: 'CONTRIBUTION_PAYMENT_RECORDED',
      targetType: 'ContributionPayment',
      targetId: payment.id,
      ipAddress: meta.ipAddress,
      metadata: {
        campaignId: campaign.id,
        membershipId: membership.id,
        amount: dto.amount,
      },
    });

    return payment;
  }

  async getCampaignSummary(choirId: string, campaignId: string) {
    const campaign = await this.prisma.contributionCampaign.findFirst({
      where: { id: campaignId, choirId },
      include: {
        payments: {
          orderBy: { paidAt: 'desc' },
          include: {
            membership: {
              select: {
                id: true,
                memberNameSnapshot: true,
                role: true,
                voicePart: true,
              },
            },
          },
        },
      },
    });

    if (!campaign) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    const totalCollected = campaign.payments.reduce(
      (sum, p) => sum + Number(p.amount),
      0,
    );

    const byMember = new Map<
      string,
      { membershipId: string; memberName: string; paidAmount: number }
    >();
    for (const p of campaign.payments) {
      const current = byMember.get(p.membershipId) ?? {
        membershipId: p.membershipId,
        memberName: p.membership.memberNameSnapshot,
        paidAmount: 0,
      };
      current.paidAmount += Number(p.amount);
      byMember.set(p.membershipId, current);
    }

    return {
      campaign: {
        id: campaign.id,
        title: campaign.title,
        description: campaign.description,
        mode: campaign.mode,
        expectedAmount: campaign.expectedAmount
          ? Number(campaign.expectedAmount)
          : null,
        currency: campaign.currency,
        dueDate: campaign.dueDate,
        status: campaign.status,
      },
      totalCollected,
      paymentsCount: campaign.payments.length,
      membersSummary: Array.from(byMember.values()),
      payments: campaign.payments,
    };
  }

  async getMyContributions(
    choirId: string,
    membershipId: string,
    query: PaginationQueryDto = {},
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 15;
    const skip = (page - 1) * limit;
    const where: Prisma.ContributionPaymentWhereInput = { choirId, membershipId };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.contributionPayment.findMany({
        where,
        skip,
        take: limit,
        orderBy: { paidAt: 'desc' },
        include: {
          campaign: {
            select: {
              id: true,
              title: true,
              mode: true,
              expectedAmount: true,
              currency: true,
              status: true,
            },
          },
        },
      }),
      this.prisma.contributionPayment.count({ where }),
    ]);

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
