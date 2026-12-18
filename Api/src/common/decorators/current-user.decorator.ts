import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import {
  AuthenticatedUser,
  ChoirContext,
} from '../interfaces/authenticated-user.interface';

export const CurrentUser = createParamDecorator(
  (
    data: keyof AuthenticatedUser | undefined,
    ctx: ExecutionContext,
  ): AuthenticatedUser | AuthenticatedUser[keyof AuthenticatedUser] | undefined => {
    const request = ctx.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    const user = request.user;
    if (!user) return undefined;
    return data ? user[data] : user;
  },
);

export const CurrentChoirContext = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): ChoirContext | undefined => {
    const request = ctx.switchToHttp().getRequest<{ choirContext?: ChoirContext }>();
    return request.choirContext;
  },
);
