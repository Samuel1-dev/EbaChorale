import { HttpStatus, Injectable } from '@nestjs/common';
import { MembershipStatus, Prisma } from '@prisma/client';
import { ErrorCode, PublicErrorMessages } from '../../common/constants/error-codes';
import { buildPaginationMeta } from '../../common/dto/pagination-query.dto';
import { AppException } from '../../common/exceptions/app.exception';
import { PrismaService } from '../../database/prisma.service';
import {
  ListMembersQueryDto,
  UpdateMyChoirProfileDto,
} from './dto/members.dto';

@Injectable()
export class MembersService {
  constructor(private readonly prisma: PrismaService) {}

  async listChoirMembers(choirId: string, query: ListMembersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.ChoirMembershipWhereInput = {
      choirId,
      status: MembershipStatus.ACTIVE,
      ...(query.role ? { role: query.role } : {}),
      ...(query.voicePart
        ? { voicePart: { equals: query.voicePart.trim(), mode: 'insensitive' } }
        : {}),
      ...(query.search
        ? {
            memberNameSnapshot: {
              contains: query.search.trim(),
              mode: 'insensitive',
            },
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.choirMembership.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ role: 'asc' }, { memberNameSnapshot: 'asc' }],
        select: {
          id: true,
          choirId: true,
          memberNameSnapshot: true,
          role: true,
          profileId: true,
          profile: {
            select: { id: true, code: true, name: true },
          },
          status: true,
          voicePart: true,
          bio: true,
          joinedAt: true,
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              phone: true,
              email: true,
              gender: true,
              profilePhotoFileId: true,
            },
          },
        },
      }),
      this.prisma.choirMembership.count({ where }),
    ]);

    return {
      items,
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  async getChoirMember(choirId: string, membershipId: string) {
    const member = await this.prisma.choirMembership.findFirst({
      where: {
        id: membershipId,
        choirId,
        status: MembershipStatus.ACTIVE,
      },
      select: {
        id: true,
        choirId: true,
        memberNameSnapshot: true,
        role: true,
        profileId: true,
        profile: {
          select: { id: true, code: true, name: true },
        },
        status: true,
        voicePart: true,
        bio: true,
        joinedAt: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            phone: true,
            email: true,
            gender: true,
            profilePhotoFileId: true,
          },
        },
      },
    });

    if (!member) {
      throw new AppException(
        PublicErrorMessages.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        ErrorCode.RESOURCE_NOT_FOUND,
      );
    }

    return member;
  }

  async updateMyChoirProfile(
    choirId: string,
    userId: string,
    dto: UpdateMyChoirProfileDto,
  ) {
    const membership = await this.prisma.choirMembership.findUnique({
      where: { userId_choirId: { userId, choirId } },
    });

    if (!membership || membership.status !== MembershipStatus.ACTIVE) {
      throw new AppException(
        PublicErrorMessages.FORBIDDEN,
        HttpStatus.FORBIDDEN,
        ErrorCode.CHOIR_MEMBERSHIP_REQUIRED,
      );
    }

    return this.prisma.choirMembership.update({
      where: { id: membership.id },
      data: {
        ...(dto.voicePart !== undefined
          ? { voicePart: dto.voicePart.trim() }
          : {}),
        ...(dto.bio !== undefined ? { bio: dto.bio.trim() } : {}),
      },
      select: {
        id: true,
        choirId: true,
        role: true,
        status: true,
        voicePart: true,
        bio: true,
        joinedAt: true,
        updatedAt: true,
      },
    });
  }
}
