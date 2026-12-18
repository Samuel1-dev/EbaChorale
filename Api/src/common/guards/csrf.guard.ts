import {
  CanActivate,
  ExecutionContext,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { ErrorCode, PublicErrorMessages } from '../constants/error-codes';
import { AppException } from '../exceptions/app.exception';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{
      method: string;
      headers: Record<string, string | string[] | undefined>;
      cookies?: Record<string, string | undefined>;
    }>();

    if (!MUTATING_METHODS.has(request.method.toUpperCase())) {
      return true;
    }

    const authHeader = request.headers.authorization;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      return true;
    }

    const authMode = request.headers['x-auth-mode'];
    const hasAuthCookies = Boolean(
      request.cookies?.eba_access_token || request.cookies?.eba_refresh_token,
    );

    if (!hasAuthCookies && authMode !== 'cookie') {
      return true;
    }

    const cookieToken = request.cookies?.eba_csrf_token;
    const headerRaw = request.headers['x-xsrf-token'];
    const headerToken = Array.isArray(headerRaw) ? headerRaw[0] : headerRaw;

    if (!cookieToken || !headerToken || !this.safeEqual(cookieToken, headerToken)) {
      throw new AppException(
        PublicErrorMessages.FORBIDDEN,
        HttpStatus.FORBIDDEN,
        ErrorCode.FORBIDDEN,
      );
    }

    return true;
  }

  private safeEqual(a: string, b: string): boolean {
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) {
      return false;
    }
    return timingSafeEqual(bufA, bufB);
  }
}
