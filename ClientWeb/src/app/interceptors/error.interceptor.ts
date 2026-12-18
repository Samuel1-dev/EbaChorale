import {
  HttpContextToken,
  HttpErrorResponse,
  HttpInterceptorFn,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { ApiErrorResponse } from '../_interfaces/api-response.interface';
import { API_PATHS } from '../config/api.config';
import {
  HTTP_FALLBACK_MESSAGES,
  USER_ERROR_MESSAGES,
} from '../config/error-messages.config';
import { AuthService } from '../services/auth.service';
import { NotificationService } from '../services/notification.service';

export const SUPPRESS_ERROR_TOAST = new HttpContextToken<boolean>(() => false);

export interface NormalizedHttpError {
  status: number;
  errorCode: string;
  userMessage: string;
}

export function extractUserErrorMessage(error: unknown): string {
  if (
    typeof error === 'object' &&
    error !== null &&
    'userMessage' in error &&
    typeof (error as { userMessage?: unknown }).userMessage === 'string'
  ) {
    return (error as { userMessage: string }).userMessage;
  }

  if (error instanceof HttpErrorResponse) {
    return mapHttpErrorToFrench(error).userMessage;
  }

  return HTTP_FALLBACK_MESSAGES.unknown;
}

function mapHttpErrorToFrench(error: HttpErrorResponse): NormalizedHttpError {
  if (error.status === 0) {
    return {
      status: 0,
      errorCode: 'NETWORK_ERROR',
      userMessage: HTTP_FALLBACK_MESSAGES.network,
    };
  }

  const body = error.error as Partial<ApiErrorResponse> | null;
  const errorCode = body?.errorCode ?? `HTTP_${error.status}`;

  if (body?.errorCode && USER_ERROR_MESSAGES[body.errorCode]) {
    return {
      status: error.status,
      errorCode,
      userMessage: USER_ERROR_MESSAGES[body.errorCode],
    };
  }

  if (error.status === 401) {
    return {
      status: 401,
      errorCode,
      userMessage: HTTP_FALLBACK_MESSAGES.unauthorized,
    };
  }
  if (error.status === 403) {
    return {
      status: 403,
      errorCode,
      userMessage: HTTP_FALLBACK_MESSAGES.forbidden,
    };
  }
  if (error.status === 404) {
    return {
      status: 404,
      errorCode,
      userMessage: HTTP_FALLBACK_MESSAGES.notFound,
    };
  }
  if (error.status >= 500) {
    return {
      status: error.status,
      errorCode,
      userMessage: HTTP_FALLBACK_MESSAGES.server,
    };
  }

  return {
    status: error.status,
    errorCode,
    userMessage: HTTP_FALLBACK_MESSAGES.unknown,
  };
}

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const notifications = inject(NotificationService);
  const authService = inject(AuthService);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) {
        const fallback: NormalizedHttpError = {
          status: 0,
          errorCode: 'UNKNOWN_ERROR',
          userMessage: HTTP_FALLBACK_MESSAGES.unknown,
        };
        if (!req.context.get(SUPPRESS_ERROR_TOAST)) {
          notifications.error(fallback.userMessage);
        }
        return throwError(() => fallback);
      }

      const normalized = mapHttpErrorToFrench(error);
      const isLoginRequest = req.url.includes(API_PATHS.auth.adminLogin);
      const isMeCheck = req.url.includes(API_PATHS.users.me);
      const suppressToast = req.context.get(SUPPRESS_ERROR_TOAST);

      if (error.status === 401 && !isLoginRequest) {
        if (!isMeCheck) {
          authService.handleDefinitiveSessionExpiration();
        }
        return throwError(() => normalized);
      }

      if (!suppressToast) {
        notifications.error(normalized.userMessage);
      }

      return throwError(() => normalized);
    }),
  );
};
