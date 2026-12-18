import { HttpClient, HttpContext, HttpHeaders } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  catchError,
  finalize,
  firstValueFrom,
  map,
  Observable,
  of,
  shareReplay,
  switchMap,
  tap,
} from 'rxjs';
import { ApiSuccessResponse } from '../_interfaces/api-response.interface';
import {
  ActiveSession,
  AdminCookieAuthResponse,
  AdminLoginRequest,
  AdminUserProfile,
  CsrfResponse,
} from '../_interfaces/auth.interface';
import { environment } from '../../environments/environment';
import { API_CONFIG, API_PATHS } from '../config/api.config';
import { SUPPRESS_ERROR_TOAST } from '../interceptors/error.interceptor';
import { SKIP_GLOBAL_LOADING } from '../interceptors/loading.interceptor';
import { NotificationService } from './notification.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly apiUrl = environment.apiUrl;

  private readonly currentUserSignal = signal<AdminUserProfile | null>(null);
  private readonly initializedSignal = signal(false);
  private csrfTokenInMemory: string | null = null;
  private refreshInFlight$: Observable<boolean> | null = null;
  private sessionHandlingInProgress = false;

  readonly currentUser = this.currentUserSignal.asReadonly();
  readonly isAuthenticated = computed(
    () => this.currentUserSignal()?.isSuperAdmin === true,
  );
  readonly isInitialized = this.initializedSignal.asReadonly();

  getCsrfToken(): string | null {
    if (this.csrfTokenInMemory) {
      return this.csrfTokenInMemory;
    }
    if (typeof document === 'undefined') {
      return null;
    }
    const prefix = `${API_CONFIG.csrfCookieName}=`;
    const match = document.cookie
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(prefix));
    if (!match) {
      return null;
    }
    const decoded = decodeURIComponent(match.slice(prefix.length));
    this.csrfTokenInMemory = decoded;
    return decoded;
  }

  ensureCsrfToken(): Observable<string> {
    const existing = this.getCsrfToken();
    if (existing) {
      return of(existing);
    }
    return this.http
      .get<ApiSuccessResponse<CsrfResponse>>(`${this.apiUrl}${API_PATHS.auth.csrf}`, {
        withCredentials: true,
      })
      .pipe(
        map((res) => {
          this.csrfTokenInMemory = res.data.csrfToken;
          return res.data.csrfToken;
        }),
      );
  }

  async initializeSession(): Promise<void> {
    if (this.initializedSignal()) {
      return;
    }
    const silentContext = new HttpContext()
      .set(SUPPRESS_ERROR_TOAST, true)
      .set(SKIP_GLOBAL_LOADING, true);

    try {
      await firstValueFrom(
        this.http
          .get<ApiSuccessResponse<CsrfResponse>>(`${this.apiUrl}${API_PATHS.auth.csrf}`, {
            withCredentials: true,
            context: silentContext,
          })
          .pipe(
            tap((res) => {
              this.csrfTokenInMemory = res.data.csrfToken;
            }),
          ),
      );
      const profileRes = await firstValueFrom(
        this.http.get<ApiSuccessResponse<AdminUserProfile>>(
          `${this.apiUrl}${API_PATHS.users.me}`,
          { withCredentials: true, context: silentContext },
        ),
      );
      if (profileRes.data?.isSuperAdmin) {
        this.currentUserSignal.set(profileRes.data);
      } else {
        this.clearClientSessionState();
      }
    } catch {
      this.clearClientSessionState();
    } finally {
      this.initializedSignal.set(true);
    }
  }

  login(payload: AdminLoginRequest): Observable<AdminUserProfile> {
    return this.ensureCsrfToken().pipe(
      switchMap((csrfToken) => {
        const headers = new HttpHeaders({
          [API_CONFIG.authModeHeaderName]: API_CONFIG.authModeCookieValue,
          [API_CONFIG.csrfHeaderName]: csrfToken,
        });
        return this.http.post<ApiSuccessResponse<AdminCookieAuthResponse>>(
          `${this.apiUrl}${API_PATHS.auth.adminLogin}`,
          payload,
          {
            withCredentials: true,
            headers,
            context: new HttpContext().set(SUPPRESS_ERROR_TOAST, true),
          },
        );
      }),
      map((res) => {
        if (res.data.csrfToken) {
          this.csrfTokenInMemory = res.data.csrfToken;
        }
        this.currentUserSignal.set(res.data.user);
        this.initializedSignal.set(true);
        return res.data.user;
      }),
    );
  }

  refreshSession(): Observable<boolean> {
    if (this.refreshInFlight$) {
      return this.refreshInFlight$;
    }

    const obs$ = this.ensureCsrfToken().pipe(
      switchMap((csrfToken) => {
        const headers = new HttpHeaders({
          [API_CONFIG.authModeHeaderName]: API_CONFIG.authModeCookieValue,
          [API_CONFIG.csrfHeaderName]: csrfToken,
        });
        return this.http.post<ApiSuccessResponse<AdminCookieAuthResponse>>(
          `${this.apiUrl}${API_PATHS.auth.refresh}`,
          {},
          {
            withCredentials: true,
            headers,
            context: new HttpContext()
              .set(SUPPRESS_ERROR_TOAST, true)
              .set(SKIP_GLOBAL_LOADING, true),
          },
        );
      }),
      map((res) => {
        if (res.data.csrfToken) {
          this.csrfTokenInMemory = res.data.csrfToken;
        }
        if (!res.data.user?.isSuperAdmin) {
          return false;
        }
        this.currentUserSignal.set(res.data.user);
        return true;
      }),
      catchError(() => of(false)),
      finalize(() => {
        this.refreshInFlight$ = null;
      }),
      shareReplay(1),
    );

    this.refreshInFlight$ = obs$;
    return obs$;
  }

  logout(): Observable<void> {
    return this.ensureCsrfToken().pipe(
      switchMap((csrfToken) => {
        const headers = new HttpHeaders({
          [API_CONFIG.authModeHeaderName]: API_CONFIG.authModeCookieValue,
          [API_CONFIG.csrfHeaderName]: csrfToken,
        });
        return this.http.post<ApiSuccessResponse<unknown>>(
          `${this.apiUrl}${API_PATHS.auth.logout}`,
          {},
          { withCredentials: true, headers },
        );
      }),
      catchError(() => of(null)),
      tap(() => {
        this.clearClientSessionState();
        this.notifications.info('Vous avez été déconnecté.', 'Déconnexion');
        void this.router.navigate(['/login']);
      }),
      map(() => undefined),
    );
  }

  logoutAll(): Observable<void> {
    return this.ensureCsrfToken().pipe(
      switchMap((csrfToken) => {
        const headers = new HttpHeaders({
          [API_CONFIG.authModeHeaderName]: API_CONFIG.authModeCookieValue,
          [API_CONFIG.csrfHeaderName]: csrfToken,
        });
        return this.http.post<ApiSuccessResponse<unknown>>(
          `${this.apiUrl}${API_PATHS.auth.logoutAll}`,
          {},
          { withCredentials: true, headers },
        );
      }),
      catchError(() => of(null)),
      tap(() => {
        this.clearClientSessionState();
        this.notifications.info(
          'Toutes les sessions actives ont été déconnectées.',
          'Sécurité',
        );
        void this.router.navigate(['/login']);
      }),
      map(() => undefined),
    );
  }

  getActiveSessions(): Observable<ActiveSession[]> {
    return this.http
      .get<ApiSuccessResponse<ActiveSession[]>>(`${this.apiUrl}${API_PATHS.auth.sessions}`, {
        withCredentials: true,
      })
      .pipe(map((res) => res.data));
  }

  revokeSession(sessionId: string): Observable<void> {
    return this.http
      .delete<ApiSuccessResponse<unknown>>(
        `${this.apiUrl}${API_PATHS.auth.sessionById(sessionId)}`,
        { withCredentials: true },
      )
      .pipe(map(() => undefined));
  }

  updateCurrentUserSnapshot(user: AdminUserProfile): void {
    this.currentUserSignal.set(user);
  }

  handleDefinitiveSessionExpiration(): void {
    if (this.sessionHandlingInProgress) {
      return;
    }
    this.sessionHandlingInProgress = true;
    const wasAuthenticated = this.currentUserSignal() !== null;
    this.clearClientSessionState();

    if (wasAuthenticated || !this.router.url.startsWith('/login')) {
      this.notifications.showSessionExpiredOnce(
        'Votre session a expiré. Veuillez vous reconnecter.',
      );
      void this.router.navigate(['/login']);
    }

    setTimeout(() => {
      this.sessionHandlingInProgress = false;
    }, 1000);
  }

  private clearClientSessionState(): void {
    this.currentUserSignal.set(null);
    this.csrfTokenInMemory = null;
  }
}
