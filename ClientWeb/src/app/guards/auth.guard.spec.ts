import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { authGuard } from './auth.guard';
import { guestGuard } from './guest.guard';

describe('authGuard & guestGuard', () => {
  let mockAuthService: {
    isInitialized: ReturnType<typeof vi.fn>;
    isAuthenticated: ReturnType<typeof vi.fn>;
    initializeSession: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    mockAuthService = {
      isInitialized: vi.fn().mockReturnValue(true),
      isAuthenticated: vi.fn().mockReturnValue(false),
      initializeSession: vi.fn().mockResolvedValue(undefined),
    };

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: mockAuthService },
      ],
    });
  });

  it('redirige vers /login lorsque l’administrateur n’est pas connecté', async () => {
    const router = TestBed.inject(Router);
    const result = await TestBed.runInInjectionContext(() =>
      authGuard({} as never, {} as never),
    );
    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login');
  });

  it('autorise la navigation privée quand l’administrateur général est authentifié', async () => {
    mockAuthService.isAuthenticated.mockReturnValue(true);
    const result = await TestBed.runInInjectionContext(() =>
      authGuard({} as never, {} as never),
    );
    expect(result).toBe(true);
  });

  it('empêche un administrateur déjà connecté d’accéder à /login via guestGuard', async () => {
    mockAuthService.isAuthenticated.mockReturnValue(true);
    const router = TestBed.inject(Router);
    const result = await TestBed.runInInjectionContext(() =>
      guestGuard({} as never, {} as never),
    );
    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/dashboard');
  });
});
