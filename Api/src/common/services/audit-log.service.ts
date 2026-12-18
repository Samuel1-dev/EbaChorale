import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { sanitizeForLog } from '../utils/crypto.util';

export interface AuditLogInput {
  requestId?: string;
  actorUserId?: string | null;
  choirId?: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

@Injectable()
export class AuditLogService {
  constructor(private readonly prisma: PrismaService) {}

  async record(input: AuditLogInput): Promise<void> {
    try {
      const sanitizedMetadata = input.metadata
        ? (sanitizeForLog(input.metadata) as Prisma.InputJsonValue)
        : ({} as Prisma.InputJsonValue);

      await this.prisma.auditLog.create({
        data: {
          requestId: input.requestId ?? null,
          actorUserId: input.actorUserId ?? null,
          choirId: input.choirId ?? null,
          action: input.action,
          targetType: input.targetType,
          targetId: input.targetId ?? null,
          metadata: sanitizedMetadata,
          ipAddress: input.ipAddress ?? null,
        },
      });
    } catch {
      // L'échec d'un log d'audit ne doit pas masquer une réponse déjà traitée,
      // mais reste silencieux côté client.
    }
  }
}
