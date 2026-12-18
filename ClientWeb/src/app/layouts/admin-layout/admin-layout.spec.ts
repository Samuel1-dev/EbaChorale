import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { AdminLayoutComponent } from './admin-layout';
import { AuthService } from '../../services/auth.service';
import { AdminDashboardService } from '../../services/admin-dashboard.service';
import { UsersService } from '../../services/users.service';
import { ConfirmDialogService } from '../../services/confirm-dialog.service';
import { NotificationService } from '../../services/notification.service';
import { AdminUserProfile } from '../../_interfaces/auth.interface';

describe('AdminLayoutComponent', () => {
  let fixture: ComponentFixture<AdminLayoutComponent>;
  let router: Router;
  let mockDashboardService: {
    getMyNotifications: ReturnType<typeof vi.fn>;
    markAllNotificationsAsRead: ReturnType<typeof vi.fn>;
    markNotificationAsRead: ReturnType<typeof vi.fn>;
  };

  const adminUser: AdminUserProfile = {
    id: 'admin-1',
    firstName: 'Samuel',
    lastName: 'Eba',
    email: 'admin@chorale-eba.org',
    phone: '+22890000000',
    gender: 'MALE',
    profilePhotoFileId: null,
    isEmailVerified: true,
    isSuperAdmin: true,
  };

  beforeEach(async () => {
    mockDashboardService = {
      getMyNotifications: vi.fn().mockReturnValue(
        of({
          items: [
            {
              id: 'notif-1',
              userId: 'admin-1',
              choirId: null,
              type: 'MEMBERSHIP_REQUEST',
              title: 'Nouvelle demande',
              body: 'Un utilisateur souhaite rejoindre Adonaï.',
              isRead: false,
              readAt: null,
              createdAt: new Date().toISOString(),
            },
          ],
          meta: { page: 1, limit: 8, total: 1, totalPages: 1 },
          unreadCount: 3,
        }),
      ),
      markAllNotificationsAsRead: vi.fn().mockReturnValue(of(undefined)),
      markNotificationAsRead: vi.fn().mockReturnValue(of(undefined)),
    };

    await TestBed.configureTestingModule({
      imports: [AdminLayoutComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            currentUser: signal(adminUser).asReadonly(),
            updateCurrentUserSnapshot: vi.fn(),
            logout: vi.fn().mockReturnValue(of(undefined)),
          },
        },
        { provide: AdminDashboardService, useValue: mockDashboardService },
        {
          provide: UsersService,
          useValue: {
            updateMyProfile: vi.fn().mockReturnValue(of(adminUser)),
          },
        },
        {
          provide: ConfirmDialogService,
          useValue: { confirm: vi.fn().mockResolvedValue(false) },
        },
        {
          provide: NotificationService,
          useValue: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
        },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(AdminLayoutComponent);
    fixture.detectChanges();
  });

  it('inverse le bouton de repli et replie la barre latérale au clic', () => {
    const toggleBtn = fixture.nativeElement.querySelector('.collapse-btn') as HTMLButtonElement;
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');

    toggleBtn.click();
    fixture.detectChanges();

    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    expect(
      fixture.nativeElement.querySelector('.collapse-btn__icon--rotated'),
    ).toBeTruthy();
    expect(
      fixture.nativeElement.querySelector('.admin-shell--collapsed'),
    ).toBeTruthy();
  });

  it('ouvre la modale du profil administrateur sans redirection vers /parametres', () => {
    const navigateSpy = vi.spyOn(router, 'navigate');
    const profileBtn = fixture.nativeElement.querySelector('.user-pill') as HTMLButtonElement;

    profileBtn.click();
    fixture.detectChanges();

    expect(navigateSpy).not.toHaveBeenCalled();
    expect(
      fixture.nativeElement.querySelector('#admin-profile-title')?.textContent,
    ).toContain('Modifier mon profil administrateur');
  });

  it('affiche le compteur rouge de notifications non lues et le supprime au clic sur la cloche', () => {
    let badge = fixture.nativeElement.querySelector('.notif-badge') as HTMLElement | null;
    expect(badge?.textContent?.trim()).toBe('3');

    const bellBtn = fixture.nativeElement.querySelector(
      '.notif-wrapper .icon-btn',
    ) as HTMLButtonElement;
    bellBtn.click();
    fixture.detectChanges();

    badge = fixture.nativeElement.querySelector('.notif-badge');
    expect(badge).toBeNull();
    expect(mockDashboardService.markAllNotificationsAsRead).toHaveBeenCalledTimes(1);
  });
});
