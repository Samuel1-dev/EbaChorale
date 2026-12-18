import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { ApiErrorResponse } from '../_interfaces/api-response.interface';
import { environment } from '../../environments/environment';
import { API_CONFIG, API_PATHS } from '../config/api.config';
import { AuthService } from '../services/auth.service';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const RETRY_HEADER = 'X-Token-Retried';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);

  if (!req.url.startsWith(environment.apiUrl)) {
    return next(req);
  }

  let headers = req.headers.set(
    API_CONFIG.authModeHeaderName,
    API_CONFIG.authModeCookieValue,
  );

  if (MUTATING_METHODS.has(req.method.toUpperCase())) {
    const csrfToken = authService.getCsrfToken();
    if (csrfToken && !headers.has(API_CONFIG.csrfHeaderName)) {
      headers = headers.set(API_CONFIG.csrfHeaderName, csrfToken);
    }
  }

  const preparedReq = req.clone({
    withCredentials: true,
    headers,
  });

  const isAuthBypassUrl =
    req.url.includes(API_PATHS.auth.refresh) ||
    req.url.includes(API_PATHS.auth.adminLogin) ||
    req.url.includes(API_PATHS.auth.csrf);

  return next(preparedReq).pipe(
    catchError((error: unknown) => {
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !isAuthBypassUrl &&
        !preparedReq.headers.has(RETRY_HEADER)
      ) {
        const apiError = error.error as Partial<ApiErrorResponse> | null;
        if (apiError?.errorCode === 'ACCESS_TOKEN_EXPIRED') {
          return authService.refreshSession().pipe(
            switchMap((refreshed) => {
              if (!refreshed) {
                return throwError(() => error);
              }
              let retryHeaders = preparedReq.headers.set(RETRY_HEADER, '1');
              const freshCsrf = authService.getCsrfToken();
              if (freshCsrf && MUTATING_METHODS.has(preparedReq.method.toUpperCase())) {
                retryHeaders = retryHeaders.set(API_CONFIG.csrfHeaderName, freshCsrf);
              }
              return next(preparedReq.clone({ headers: retryHeaders }));
            }),
          );
        }
      }
      return throwError(() => error);
    }),
  );
};
