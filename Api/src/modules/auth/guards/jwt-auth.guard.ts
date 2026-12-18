import {
  CanActivate,
  ExecutionContext,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { SessionStatus, UserStatus } from '@prisma/client';
import { ErrorCode, PublicErrorMessages } from '../../../common/constants/error-codes';
import { IS_PUBLIC_KEY } from '../../../common/decorators/public.decorator';
import { AppException } from '../../../common/exceptions/app.exception';
import { AuthenticatedUser } from '../../../common/interfaces/authenticated-user.interface';
import { PrismaService } from '../../../database/prisma.service';
import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
} from '../services/web-auth-cookie.service';

interface AccessJwtPayload {
  sub?: string;
  sid?: string;
  email?: string;
  isSuperAdmin?: boolean;
  type?: string;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{
      headers: Record<string, string | string[] | undefined>;
      cookies?: Record<string, string | undefined>;
      user?: AuthenticatedUser;
    }>();

    const bearerToken = this.extractBearerToken(request.headers.authorization);
    const cookieToken = request.cookies?.[ACCESS_COOKIE_NAME];
    const token = bearerToken ?? cookieToken ?? null;

    if (!token) {
      if (request.cookies?.[REFRESH_COOKIE_NAME]) {
        throw new AppException(
          PublicErrorMessages.ACCESS_TOKEN_EXPIRED,
          HttpStatus.UNAUTHORIZED,
          ErrorCode.ACCESS_TOKEN_EXPIRED,
        );
      }

      throw new AppException(
        PublicErrorMessages.PLEASE_RELOGIN,
        HttpStatus.UNAUTHORIZED,
        ErrorCode.SESSION_INVALID,
      );
    }

    const secret =
      this.configService.get<string>('auth.jwtAccessSecret') ?? '';

    let payload: AccessJwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<AccessJwtPayload>(token, {
        secret,
      });
    } catch (error) {
      if (
        error instanceof Error &&
        error.name === 'TokenExpiredError'
      ) {
        throw new AppException(
          PublicErrorMessages.ACCESS_TOKEN_EXPIRED,
          HttpStatus.UNAUTHORIZED,
          ErrorCode.ACCESS_TOKEN_EXPIRED,
        );
      }

      throw new AppException(
        PublicErrorMessages.PLEASE_RELOGIN,
        HttpStatus.UNAUTHORIZED,
        ErrorCode.SESSION_INVALID,
      );
    }

    if (!payload.sub || !payload.sid || payload.type !== 'access') {
      throw new AppException(
        PublicErrorMessages.PLEASE_RELOGIN,
        HttpStatus.UNAUTHORIZED,
        ErrorCode.SESSION_INVALID,
      );
    }

    const session = await this.prisma.session.findUnique({
      where: { id: payload.sid },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            isSuperAdmin: true,
            isEmailVerified: true,
            status: true,
          },
        },
      },
    });

    const now = new Date();
    if (
      !session ||
      session.userId !== payload.sub ||
      session.status !== SessionStatus.ACTIVE ||
      session.expiresAt <= now
    ) {
      throw new AppException(
        PublicErrorMessages.PLEASE_RELOGIN,
        HttpStatus.UNAUTHORIZED,
        ErrorCode.SESSION_INVALID,
      );
    }

    if (
      !session.user ||
      !session.user.isEmailVerified ||
      session.user.status !== UserStatus.ACTIVE
    ) {
      throw new AppException(
        PublicErrorMessages.PLEASE_RELOGIN,
        HttpStatus.UNAUTHORIZED,
        ErrorCode.ACCOUNT_DISABLED,
      );
    }

    if (now.getTime() - session.lastActivityAt.getTime() > 60_000) {
      void this.prisma.session
        .update({
          where: { id: session.id },
          data: { lastActivityAt: now },
        })
        .catch(() => undefined);
    }

    request.user = {
      userId: session.user.id,
      sessionId: session.id,
      email: session.user.email,
      isSuperAdmin: session.user.isSuperAdmin,
    };

    return true;
  }

  private extractBearerToken(
    authHeader: string | string[] | undefined,
  ): string | null {
    if (!authHeader || Array.isArray(authHeader)) {
      return null;
    }
    const [scheme, token] = authHeader.split(' ');
    if (scheme !== 'Bearer' || !token) {
      return null;
    }
    return token.trim();
  }
}
