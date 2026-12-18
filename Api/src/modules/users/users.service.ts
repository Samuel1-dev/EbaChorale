import { HttpStatus, Injectable } from '@nestjs/common';
import { RefreshTokenStatus, SessionStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import { ErrorCode, PublicErrorMessages } from '../../common/constants/error-codes';
import { AppException } from '../../common/exceptions/app.exception';
import { AuditLogService } from '../../common/services/audit-log.service';
import { PrismaService } from '../../database/prisma.service';
import { ChangePasswordDto, UpdateMyProfileDto } from './dto/users.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  async getMyProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        gender: true,
        profilePhotoFileId: true,
        isEmailVerified: true,
        isSuperAdmin: true,
        status: true,
        lastLoginAt: true,
        createdAt: true,
        memberships: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            choirId: true,
            role: true,
            status: true,
            voicePart: true,
            joinedAt: true,
            requestedAt: true,
            choir: {
              select: {
                id: true,
                code: true,
                name: true,
                photoFileId: true,
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    return user;
  }

  async updateMyProfile(userId: string, dto: UpdateMyProfileDto) {
    if (dto.profilePhotoFileId) {
      const file = await this.prisma.storedFile.findUnique({
        where: { id: dto.profilePhotoFileId },
        select: { id: true },
      });
      if (!file) {
        throw new AppException(
          PublicErrorMessages.INVALID_REQUEST_DATA,
          HttpStatus.BAD_REQUEST,
          ErrorCode.VALIDATION_ERROR,
        );
      }
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.firstName !== undefined
          ? { firstName: dto.firstName.trim() }
          : {}),
        ...(dto.lastName !== undefined
          ? { lastName: dto.lastName.trim() }
          : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
        ...(dto.gender !== undefined ? { gender: dto.gender } : {}),
        ...(dto.profilePhotoFileId !== undefined
          ? { profilePhotoFileId: dto.profilePhotoFileId }
          : {}),
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        gender: true,
        profilePhotoFileId: true,
        isEmailVerified: true,
        isSuperAdmin: true,
        updatedAt: true,
      },
    });

    return updated;
  }

  async changePassword(
    userId: string,
    currentSessionId: string,
    dto: ChangePasswordDto,
    meta: { requestId?: string; ipAddress?: string },
  ): Promise<{ changed: boolean }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true },
    });

    if (!user) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    const matches = await argon2.verify(user.passwordHash, dto.currentPassword);
    if (!matches) {
      throw new AppException(
        PublicErrorMessages.INVALID_CREDENTIALS,
        HttpStatus.UNAUTHORIZED,
        ErrorCode.INVALID_CREDENTIALS,
      );
    }

    const newHash = await argon2.hash(dto.newPassword, {
      type: argon2.argon2id,
    });
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash: newHash },
      });

      await tx.session.updateMany({
        where: {
          userId,
          id: { not: currentSessionId },
          status: SessionStatus.ACTIVE,
        },
        data: {
          status: SessionStatus.REVOKED,
          revokedReason: 'PASSWORD_CHANGED',
          revokedAt: now,
        },
      });

      await tx.refreshTokenRecord.updateMany({
        where: {
          session: {
            userId,
            id: { not: currentSessionId },
          },
          status: RefreshTokenStatus.ACTIVE,
        },
        data: {
          status: RefreshTokenStatus.REVOKED,
          revokedAt: now,
        },
      });
    });

    await this.auditLogService.record({
      requestId: meta.requestId,
      actorUserId: userId,
      action: 'USER_PASSWORD_CHANGED',
      targetType: 'User',
      targetId: userId,
      ipAddress: meta.ipAddress,
    });

    return { changed: true };
  }
}
