import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { environment } from '../../environments/environment';
import { API_CONFIG, API_PATHS } from '../config/api.config';
import { AuthService } from './auth.service';
import { NotificationService } from './notification.service';

describe('AuthService', () => {
  let service: AuthService;
  let httpTesting: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: NotificationService,
          useValue: {
            info: vi.fn(),
            showSessionExpiredOnce: vi.fn(),
            error: vi.fn(),
            success: vi.fn(),
          },
        },
      ],
    });

    service = TestBed.inject(AuthService);
    httpTesting = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('authentifie l’administrateur via cookies HttpOnly + CSRF sans stocker de jeton en localStorage', () => {
    const localStorageSpy = vi.spyOn(Storage.prototype, 'setItem');
    let loggedInEmail = '';

    service
      .login({
        email: 'admin@chorale-eba.org',
        password: 'SecretPassword123!',
        deviceType: 'WEB',
        deviceInfo: 'Vitest',
      })
      .subscribe((user) => {
        loggedInEmail = user.email;
      });

    const csrfReq = httpTesting.expectOne(`${environment.apiUrl}${API_PATHS.auth.csrf}`);
    expect(csrfReq.request.withCredentials).toBe(true);
    csrfReq.flush({
      success: true,
      data: { csrfToken: 'csrf-test-token' },
    });

    const loginReq = httpTesting.expectOne(`${environment.apiUrl}${API_PATHS.auth.adminLogin}`);
    expect(loginReq.request.withCredentials).toBe(true);
    expect(loginReq.request.headers.get(API_CONFIG.authModeHeaderName)).toBe(
      API_CONFIG.authModeCookieValue,
    );
    expect(loginReq.request.headers.get(API_CONFIG.csrfHeaderName)).toBe('csrf-test-token');

    loginReq.flush({
      success: true,
      data: {
        expiresIn: '15m',
        sessionId: 'sess-1',
        authMode: 'cookie',
        csrfToken: 'csrf-test-token-2',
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

    expect(loggedInEmail).toBe('admin@chorale-eba.org');
    expect(service.isAuthenticated()).toBe(true);
    expect(service.getCsrfToken()).toBe('csrf-test-token-2');
    expect(localStorageSpy).not.toHaveBeenCalled();

    localStorageSpy.mockRestore();
  });

  it('nettoie l’état client et redirige vers /login lors de la déconnexion', () => {
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    service.updateCurrentUserSnapshot({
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

    service.logout().subscribe();

    const csrfReq = httpTesting.expectOne(`${environment.apiUrl}${API_PATHS.auth.csrf}`);
    csrfReq.flush({ success: true, data: { csrfToken: 'csrf-logout' } });

    const logoutReq = httpTesting.expectOne(`${environment.apiUrl}${API_PATHS.auth.logout}`);
    logoutReq.flush({ success: true, data: { loggedOut: true } });

    expect(service.isAuthenticated()).toBe(false);
    expect(service.currentUser()).toBeNull();
    expect(navigateSpy).toHaveBeenCalledWith(['/login']);
  });
});
