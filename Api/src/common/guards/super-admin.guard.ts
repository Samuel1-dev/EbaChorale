import {
  CanActivate,
  ExecutionContext,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode, PublicErrorMessages } from '../constants/error-codes';
import { SUPER_ADMIN_ONLY_KEY } from '../decorators/choir-permissions.decorator';
import { AppException } from '../exceptions/app.exception';
import { AuthenticatedUser } from '../interfaces/authenticated-user.interface';

@Injectable()
export class SuperAdminGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isSuperAdminRequired = this.reflector.getAllAndOverride<boolean>(
      SUPER_ADMIN_ONLY_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!isSuperAdminRequired) {
      return true;
    }

    const request = context
      .switchToHttp()
      .getRequest<{ user?: AuthenticatedUser }>();

    if (!request.user?.isSuperAdmin) {
      throw new AppException(
        PublicErrorMessages.FORBIDDEN,
        HttpStatus.FORBIDDEN,
        ErrorCode.SUPER_ADMIN_REQUIRED,
      );
    }

    return true;
  }
}
