import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { errorInterceptor, NormalizedHttpError } from './error.interceptor';
import { AuthService } from '../services/auth.service';
import { NotificationService } from '../services/notification.service';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let httpTesting: HttpTestingController;
  let mockAuthService: { handleDefinitiveSessionExpiration: ReturnType<typeof vi.fn> };
  let mockNotifications: { error: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    mockAuthService = {
      handleDefinitiveSessionExpiration: vi.fn(),
    };
    mockNotifications = {
      error: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: mockAuthService },
        { provide: NotificationService, useValue: mockNotifications },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('déclenche handleDefinitiveSessionExpiration sur une erreur HTTP 401', () => {
    let caughtError: NormalizedHttpError | undefined;

    http.get('/api/v1/admin/users').subscribe({
      error: (err: NormalizedHttpError) => {
        caughtError = err;
      },
    });

    const req = httpTesting.expectOne('/api/v1/admin/users');
    req.flush(
      { errorCode: 'SESSION_INVALID', message: 'internal detail' },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(mockAuthService.handleDefinitiveSessionExpiration).toHaveBeenCalledTimes(1);
    expect(caughtError?.userMessage).toBe('Votre session a expiré. Veuillez vous reconnecter.');
  });

  it('affiche le message français de permission refusée sur HTTP 403 sans déconnecter', () => {
    let caughtError: NormalizedHttpError | undefined;

    http.get('/api/v1/admin/choirs').subscribe({
      error: (err: NormalizedHttpError) => {
        caughtError = err;
      },
    });

    const req = httpTesting.expectOne('/api/v1/admin/choirs');
    req.flush(
      { errorCode: 'FORBIDDEN', message: 'Prisma stack detail' },
      { status: 403, statusText: 'Forbidden' },
    );

    expect(mockAuthService.handleDefinitiveSessionExpiration).not.toHaveBeenCalled();
    expect(mockNotifications.error).toHaveBeenCalledWith(
      "Vous n'êtes pas autorisé à effectuer cette opération.",
    );
    expect(caughtError?.userMessage).toBe(
      "Vous n'êtes pas autorisé à effectuer cette opération.",
    );
  });
});
