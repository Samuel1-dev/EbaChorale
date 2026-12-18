import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CookieOptions, Response } from 'express';
import { generateOpaqueToken } from '../../../common/utils/crypto.util';

export const ACCESS_COOKIE_NAME = 'eba_access_token';
export const REFRESH_COOKIE_NAME = 'eba_refresh_token';
export const CSRF_COOKIE_NAME = 'eba_csrf_token';

@Injectable()
export class WebAuthCookieService {
  private readonly sameSite: 'lax' | 'strict' | 'none';
  private readonly secure: boolean;
  private readonly domain: string;
  private readonly refreshTtlDays: number;

  constructor(private readonly configService: ConfigService) {
    this.sameSite =
      this.configService.get<'lax' | 'strict' | 'none'>('app.cookieSameSite') ??
      'lax';
    this.secure =
      this.configService.get<boolean>('app.cookieSecure') ?? false;
    this.domain = this.configService.get<string>('app.cookieDomain') ?? '';
    this.refreshTtlDays =
      this.configService.get<number>('auth.refreshTokenTtlDays') ?? 30;
  }

  issueCsrfCookie(res: Response, existingToken?: string): string {
    const token =
      existingToken && existingToken.length >= 16
        ? existingToken
        : generateOpaqueToken(32);

    res.cookie(CSRF_COOKIE_NAME, token, this.buildOptions(false, this.refreshTtlDays * 24 * 60 * 60 * 1000));
    return token;
  }

  setAuthCookies(
    res: Response,
    accessToken: string,
    refreshToken: string,
  ): string {
    const accessMaxAgeMs = 15 * 60 * 1000;
    const refreshMaxAgeMs = this.refreshTtlDays * 24 * 60 * 60 * 1000;

    res.cookie(
      ACCESS_COOKIE_NAME,
      accessToken,
      this.buildOptions(true, accessMaxAgeMs),
    );
    res.cookie(
      REFRESH_COOKIE_NAME,
      refreshToken,
      this.buildOptions(true, refreshMaxAgeMs),
    );

    return this.issueCsrfCookie(res);
  }

  clearAuthCookies(res: Response): void {
    const baseHttpOnly = this.buildClearOptions(true);
    const baseReadable = this.buildClearOptions(false);
    res.clearCookie(ACCESS_COOKIE_NAME, baseHttpOnly);
    res.clearCookie(REFRESH_COOKIE_NAME, baseHttpOnly);
    res.clearCookie(CSRF_COOKIE_NAME, baseReadable);
  }

  private buildOptions(httpOnly: boolean, maxAge: number): CookieOptions {
    return {
      httpOnly,
      secure: this.secure,
      sameSite: this.sameSite,
      path: '/',
      maxAge,
      ...(this.domain ? { domain: this.domain } : {}),
    };
  }

  private buildClearOptions(httpOnly: boolean): CookieOptions {
    return {
      httpOnly,
      secure: this.secure,
      sameSite: this.sameSite,
      path: '/',
      ...(this.domain ? { domain: this.domain } : {}),
    };
  }
}
