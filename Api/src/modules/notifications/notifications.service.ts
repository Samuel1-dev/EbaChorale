import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DeviceType,
  MembershipStatus,
  NotificationType,
  Prisma,
} from '@prisma/client';
import * as admin from 'firebase-admin';
import { ErrorCode, PublicErrorMessages } from '../../common/constants/error-codes';
import {
  buildPaginationMeta,
  PaginationQueryDto,
} from '../../common/dto/pagination-query.dto';
import { AppException } from '../../common/exceptions/app.exception';
import { AppLoggerService } from '../../common/utils/app-logger.service';
import { PrismaService } from '../../database/prisma.service';
import {
  RegisterDeviceTokenDto,
  UnregisterDeviceTokenDto,
  UpdateNotificationPreferencesDto,
} from './dto/notifications.dto';

@Injectable()
export class NotificationsService {
  private fcmApp: admin.app.App | null = null;
  private readonly fcmEnabled: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly logger: AppLoggerService,
  ) {
    this.fcmEnabled = this.configService.get<boolean>('fcm.enabled') ?? false;
    if (this.fcmEnabled) {
      const projectId = this.configService.get<string>('fcm.projectId');
      const clientEmail = this.configService.get<string>('fcm.clientEmail');
      const privateKey = this.configService.get<string>('fcm.privateKey');
      if (projectId && clientEmail && privateKey) {
        this.fcmApp =
          admin.apps.length > 0
            ? admin.app()
            : admin.initializeApp({
                credential: admin.credential.cert({
                  projectId,
                  clientEmail,
                  privateKey,
                }),
              });
      }
    }
  }

  async registerDeviceToken(
    userId: string,
    sessionId: string,
    dto: RegisterDeviceTokenDto,
  ) {
    return this.prisma.deviceToken.upsert({
      where: { token: dto.token.trim() },
      update: {
        userId,
        sessionId,
        platform: dto.platform ?? DeviceType.ANDROID,
        isActive: true,
        lastUsedAt: new Date(),
      },
      create: {
        userId,
        sessionId,
        token: dto.token.trim(),
        platform: dto.platform ?? DeviceType.ANDROID,
        isActive: true,
      },
      select: {
        id: true,
        platform: true,
        isActive: true,
        lastUsedAt: true,
      },
    });
  }

  async unregisterDeviceToken(
    userId: string,
    dto: UnregisterDeviceTokenDto,
  ): Promise<{ unregistered: boolean }> {
    await this.prisma.deviceToken.updateMany({
      where: { userId, token: dto.token.trim() },
      data: { isActive: false },
    });
    return { unregistered: true };
  }

  async getPreferences(userId: string) {
    return this.prisma.notificationPreference.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async upsertPreferences(
    userId: string,
    dto: UpdateNotificationPreferencesDto,
  ) {
    const choirId = dto.choirId ?? null;
    if (choirId) {
      const membership = await this.prisma.choirMembership.findUnique({
        where: { userId_choirId: { userId, choirId } },
        select: { status: true },
      });
      if (!membership || membership.status !== MembershipStatus.ACTIVE) {
        throw new AppException(
          PublicErrorMessages.FORBIDDEN,
          HttpStatus.FORBIDDEN,
          ErrorCode.CHOIR_MEMBERSHIP_REQUIRED,
        );
      }
    }

    const existing = await this.prisma.notificationPreference.findFirst({
      where: { userId, choirId },
    });

    const data = {
      ...(dto.announcementsEnabled !== undefined
        ? { announcementsEnabled: dto.announcementsEnabled }
        : {}),
      ...(dto.rehearsalsEnabled !== undefined
        ? { rehearsalsEnabled: dto.rehearsalsEnabled }
        : {}),
      ...(dto.eventsEnabled !== undefined
        ? { eventsEnabled: dto.eventsEnabled }
        : {}),
      ...(dto.cultesEnabled !== undefined
        ? { cultesEnabled: dto.cultesEnabled }
        : {}),
      ...(dto.contributionsEnabled !== undefined
        ? { contributionsEnabled: dto.contributionsEnabled }
        : {}),
      ...(dto.attendanceEnabled !== undefined
        ? { attendanceEnabled: dto.attendanceEnabled }
        : {}),
      ...(dto.pushEnabled !== undefined
        ? { pushEnabled: dto.pushEnabled }
        : {}),
    };

    if (existing) {
      return this.prisma.notificationPreference.update({
        where: { id: existing.id },
        data,
      });
    }

    return this.prisma.notificationPreference.create({
      data: {
        userId,
        choirId,
        ...data,
      },
    });
  }

  async listMyNotifications(userId: string, query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.NotificationWhereInput = { userId };

    const [items, total, unreadCount] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    return {
      items,
      unreadCount,
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  async markAsRead(userId: string, notificationId: string) {
    const existing = await this.prisma.notification.findFirst({
      where: { id: notificationId, userId },
    });

    if (!existing) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    return this.prisma.notification.update({
      where: { id: existing.id },
      data: { isRead: true, readAt: existing.readAt ?? new Date() },
    });
  }

  async markAllAsRead(userId: string): Promise<{ updatedCount: number }> {
    const res = await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return { updatedCount: res.count };
  }

  async dispatchToChoirMembers(params: {
    choirId: string;
    type: NotificationType;
    title: string;
    body: string;
    data?: Record<string, string>;
    excludeUserId?: string;
  }): Promise<void> {
    const activeMemberships = await this.prisma.choirMembership.findMany({
      where: {
        choirId: params.choirId,
        status: MembershipStatus.ACTIVE,
        userId: { not: null },
      },
      select: { userId: true },
    });

    const userIds = activeMemberships
      .map((m) => m.userId)
      .filter((id): id is string => !!id && id !== params.excludeUserId);

    if (userIds.length === 0) return;

    const preferences = await this.prisma.notificationPreference.findMany({
      where: {
        userId: { in: userIds },
        OR: [{ choirId: params.choirId }, { choirId: null }],
      },
    });

    const pushTokensToSend: string[] = [];
    const eligibleUserIds: string[] = [];

    for (const uid of userIds) {
      const choirPref = preferences.find(
        (p) => p.userId === uid && p.choirId === params.choirId,
      );
      const globalPref = preferences.find(
        (p) => p.userId === uid && p.choirId === null,
      );
      const pref = choirPref ?? globalPref;

      if (!this.isTypeEnabled(pref, params.type)) {
        continue;
      }

      eligibleUserIds.push(uid);
      if (!pref || pref.pushEnabled) {
        const tokens = await this.prisma.deviceToken.findMany({
          where: { userId: uid, isActive: true },
          select: { token: true },
        });
        pushTokensToSend.push(...tokens.map((t) => t.token));
      }
    }

    if (eligibleUserIds.length > 0) {
      const now = new Date();
      await this.prisma.notification.createMany({
        data: eligibleUserIds.map((uid) => ({
          userId: uid,
          choirId: params.choirId,
          type: params.type,
          title: params.title,
          body: params.body,
          data: (params.data ?? {}) as Prisma.InputJsonValue,
          sentPushAt: pushTokensToSend.length > 0 ? now : null,
        })),
      });
    }

    if (this.fcmEnabled && this.fcmApp && pushTokensToSend.length > 0) {
      try {
        await this.fcmApp.messaging().sendEachForMulticast({
          tokens: pushTokensToSend,
          notification: {
            title: params.title,
            body: params.body,
          },
          data: params.data,
        });
      } catch (err) {
        this.logger.warn('FCM multicast dispatch failed', {
          module: 'NotificationsService',
          details: {
            error: err instanceof Error ? err.message : 'unknown',
          },
        });
      }
    }
  }

  private isTypeEnabled(
    pref:
      | {
          announcementsEnabled: boolean;
          rehearsalsEnabled: boolean;
          eventsEnabled: boolean;
          cultesEnabled: boolean;
          contributionsEnabled: boolean;
          attendanceEnabled: boolean;
        }
      | undefined,
    type: NotificationType,
  ): boolean {
    if (!pref) return true;
    switch (type) {
      case NotificationType.ANNOUNCEMENT:
        return pref.announcementsEnabled;
      case NotificationType.REHEARSAL_REMINDER:
        return pref.rehearsalsEnabled;
      case NotificationType.EVENT_REMINDER:
        return pref.eventsEnabled;
      case NotificationType.CULTE_PUBLISHED:
        return pref.cultesEnabled;
      case NotificationType.CONTRIBUTION_REMINDER:
      case NotificationType.CONTRIBUTION_RECORDED:
        return pref.contributionsEnabled;
      case NotificationType.ABSENCE_DECISION:
        return pref.attendanceEnabled;
      default:
        return true;
    }
  }
}
