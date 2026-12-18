import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { environment } from '../../environments/environment';
import { API_CONFIG, API_PATHS } from '../config/api.config';
import { AuthService } from '../services/auth.service';
import { NotificationService } from '../services/notification.service';
import { authInterceptor } from './auth.interceptor';
import { errorInterceptor, NormalizedHttpError } from './error.interceptor';
import { loadingInterceptor } from './loading.interceptor';

describe('Chaîne HTTP (loadingInterceptor -> errorInterceptor -> authInterceptor)', () => {
  let http: HttpClient;
  let httpTesting: HttpTestingController;
  let authService: AuthService;
  let router: Router;
  let mockNotifications: {
    info: ReturnType<typeof vi.fn>;
    showSessionExpiredOnce: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
    success: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    mockNotifications = {
      info: vi.fn(),
      showSessionExpiredOnce: vi.fn(),
      error: vi.fn(),
      success: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(
          withInterceptors([
            loadingInterceptor,
            errorInterceptor,
            authInterceptor,
          ]),
        ),
        provideHttpClientTesting(),
        { provide: NotificationService, useValue: mockNotifications },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    document.cookie = `${API_CONFIG.csrfCookieName}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
    httpTesting.verify();
  });

  it('renouvelle automatiquement le token sur 401 ACCESS_TOKEN_EXPIRED et rejoue la requête sans déconnecter', () => {
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    let responseData: unknown;

    authService.updateCurrentUserSnapshot({
      id: 'admin-1',
      firstName: 'Samuel',
      lastName: 'Eba',
      email: 'admin@chorale-eba.org',
      phone: '+22890000000',
      gender: 'MALE',
      profilePhotoFileId: null,
      isEmailVerified: true,
      isSuperAdmin: true,
    });

    // Initialise un jeton CSRF en mémoire comme après le login
    document.cookie = `${API_CONFIG.csrfCookieName}=csrf-initial; path=/`;

    http
      .get<{ success: boolean; data: { totalUsers: number } }>(
        `${environment.apiUrl}${API_PATHS.admin.dashboard}`,
      )
      .subscribe((res) => {
        responseData = res.data;
      });

    const firstReq = httpTesting.expectOne(`${environment.apiUrl}${API_PATHS.admin.dashboard}`);
    firstReq.flush(
      { errorCode: 'ACCESS_TOKEN_EXPIRED', message: 'Votre session a expiré.' },
      { status: 401, statusText: 'Unauthorized' },
    );

    const refreshReq = httpTesting.expectOne(`${environment.apiUrl}${API_PATHS.auth.refresh}`);
    expect(refreshReq.request.withCredentials).toBe(true);
    expect(refreshReq.request.headers.get(API_CONFIG.authModeHeaderName)).toBe(
      API_CONFIG.authModeCookieValue,
    );
    expect(refreshReq.request.headers.get(API_CONFIG.csrfHeaderName)).toBe('csrf-initial');

    refreshReq.flush({
      success: true,
      data: {
        expiresIn: '15m',
        sessionId: 'sess-1',
        authMode: 'cookie',
        csrfToken: 'csrf-rotated',
        user: {
          id: 'admin-1',
          firstName: 'Samuel',
          lastName: 'Eba',
          email: 'admin@chorale-eba.org',
          phone: '+22890000000',
          gender: 'MALE',
          profilePhotoFileId: null,
          isEmailVerified: true,
          isSuperAdmin: true,
        },
      },
    });

    const retriedReq = httpTesting.expectOne(`${environment.apiUrl}${API_PATHS.admin.dashboard}`);
    expect(retriedReq.request.headers.get('X-Token-Retried')).toBe('1');
    retriedReq.flush({
      success: true,
      data: { totalUsers: 42 },
    });

    expect(responseData).toEqual({ totalUsers: 42 });
    expect(authService.isAuthenticated()).toBe(true);
    expect(mockNotifications.showSessionExpiredOnce).not.toHaveBeenCalled();
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it('déconnecte uniquement lorsque le refresh échoue définitivement', () => {
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    let caught: NormalizedHttpError | undefined;

    authService.updateCurrentUserSnapshot({
      id: 'admin-1',
      firstName: 'Samuel',
      lastName: 'Eba',
      email: 'admin@chorale-eba.org',
      phone: '+22890000000',
      gender: 'MALE',
      profilePhotoFileId: null,
      isEmailVerified: true,
      isSuperAdmin: true,
    });

    document.cookie = `${API_CONFIG.csrfCookieName}=csrf-initial; path=/`;

    http.get(`${environment.apiUrl}${API_PATHS.admin.users}`).subscribe({
      error: (err: NormalizedHttpError) => {
        caught = err;
      },
    });

    const firstReq = httpTesting.expectOne(`${environment.apiUrl}${API_PATHS.admin.users}`);
    firstReq.flush(
      { errorCode: 'ACCESS_TOKEN_EXPIRED', message: 'Expired' },
      { status: 401, statusText: 'Unauthorized' },
    );

    const refreshReq = httpTesting.expectOne(`${environment.apiUrl}${API_PATHS.auth.refresh}`);
    refreshReq.flush(
      { errorCode: 'REFRESH_TOKEN_EXPIRED', message: 'Expired refresh' },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(caught?.status).toBe(401);
    expect(authService.isAuthenticated()).toBe(false);
    expect(mockNotifications.showSessionExpiredOnce).toHaveBeenCalledTimes(1);
    expect(navigateSpy).toHaveBeenCalledWith(['/login']);
  });
});
