import { Component, DestroyRef, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { debounceTime, distinctUntilChanged, map } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { AdminDashboardService } from '../../services/admin-dashboard.service';
import { UsersService } from '../../services/users.service';
import { ConfirmDialogService } from '../../services/confirm-dialog.service';
import { NotificationService } from '../../services/notification.service';
import { NotificationItem } from '../../_interfaces/audit-notification.interface';
import { Gender } from '../../_interfaces/auth.interface';
import { extractUserErrorMessage } from '../../interceptors/error.interceptor';
import { CustomValidators } from '../../shared/validators/custom-validators';
import { markFormGroupTouched, shouldDisplayControlError } from '../../shared/utils/form-error.util';
import { FormErrorComponent } from '../../shared/components/form-error/form-error';

interface NavItem {
  label: string;
  route: string;
  icon: 'dashboard' | 'users' | 'choirs' | 'memberships' | 'roles' | 'logs' | 'settings';
}

@Component({
  selector: 'app-admin-layout',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    FormErrorComponent,
  ],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.scss',
})
export class AdminLayoutComponent implements OnInit, OnDestroy {
  private readonly authService = inject(AuthService);
  private readonly dashboardService = inject(AdminDashboardService);
  private readonly usersService = inject(UsersService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly notificationService = inject(NotificationService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private notificationsTimerId: ReturnType<typeof setInterval> | null = null;

  protected readonly sidebarCollapsed = signal(false);
  protected readonly mobileMenuOpen = signal(false);
  protected readonly notificationsOpen = signal(false);
  protected readonly notifications = signal<NotificationItem[]>([]);
  protected readonly unreadCount = signal(0);
  protected readonly globalSearchControl = new FormControl('', { nonNullable: true });

  protected readonly profileModalOpen = signal(false);
  protected readonly profileSubmitted = signal(false);
  protected readonly profileSaving = signal(false);
  protected readonly profileError = signal<string | null>(null);

  protected readonly profileForm = this.fb.nonNullable.group({
    firstName: [
      '',
      [
        CustomValidators.requiredField('Le prénom'),
        CustomValidators.minChars(2, 'Le prénom'),
        CustomValidators.maxChars(80, 'Le prénom'),
      ],
    ],
    lastName: [
      '',
      [
        CustomValidators.requiredField('Le nom'),
        CustomValidators.minChars(2, 'Le nom'),
        CustomValidators.maxChars(80, 'Le nom'),
      ],
    ],
    phone: [
      '',
      [
        CustomValidators.requiredField('Le numéro de téléphone'),
        CustomValidators.phoneFormat(),
      ],
    ],
    gender: ['MALE' as Gender, [CustomValidators.requiredField('Le sexe')]],
  });

  protected readonly currentUser = this.authService.currentUser;
  protected readonly userInitials = computed(() => {
    const user = this.currentUser();
    if (!user) {
      return 'AD';
    }
    const first = user.firstName.trim().charAt(0).toUpperCase();
    const last = user.lastName.trim().charAt(0).toUpperCase();
    return `${first}${last}` || 'AD';
  });

  protected readonly mainNavItems: NavItem[] = [
    { label: 'Tableau de bord', route: '/dashboard', icon: 'dashboard' },
    { label: 'Utilisateurs', route: '/utilisateurs', icon: 'users' },
    { label: 'Chorales', route: '/chorales', icon: 'choirs' },
    { label: 'Adhésions', route: '/adhesions', icon: 'memberships' },
    { label: 'Rôles & Permissions', route: '/roles-profils', icon: 'roles' },
    { label: 'Journaux d’audit', route: '/journaux', icon: 'logs' },
  ];

  protected readonly supportNavItems: NavItem[] = [
    { label: 'Paramètres', route: '/parametres', icon: 'settings' },
  ];

  ngOnInit(): void {
    this.loadNotifications();
    this.notificationsTimerId = setInterval(() => {
      if (!this.notificationsOpen()) {
        this.loadNotifications();
      }
    }, 30000);

    this.globalSearchControl.valueChanges
      .pipe(
        map((value) => value.trim()),
        debounceTime(250),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((query) => {
        const onUsersPage = this.router.url.startsWith('/utilisateurs');
        if (!query && !onUsersPage) {
          return;
        }
        void this.router.navigate(['/utilisateurs'], {
          queryParams: query ? { search: query } : {},
          replaceUrl: onUsersPage,
        });
      });
  }

  ngOnDestroy(): void {
    if (this.notificationsTimerId !== null) {
      clearInterval(this.notificationsTimerId);
      this.notificationsTimerId = null;
    }
  }

  protected toggleSidebar(): void {
    this.sidebarCollapsed.update((value) => !value);
  }

  protected toggleMobileMenu(): void {
    this.mobileMenuOpen.update((value) => !value);
  }

  protected closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  protected toggleNotifications(): void {
    const next = !this.notificationsOpen();
    this.notificationsOpen.set(next);

    if (next) {
      const hadUnread = this.unreadCount() > 0;
      this.unreadCount.set(0);

      if (hadUnread) {
        this.dashboardService.markAllNotificationsAsRead().subscribe({
          next: () => {
            this.notifications.update((items) =>
              items.map((item) => ({ ...item, isRead: true })),
            );
          },
          error: () => {
            // Erreur déjà gérée par ErrorInterceptor
          },
        });
      }

      this.dashboardService.getMyNotifications(1, 15).subscribe({
        next: (res) => {
          this.notifications.set(
            hadUnread ? res.items.map((item) => ({ ...item, isRead: true })) : res.items,
          );
          if (!hadUnread) {
            this.unreadCount.set(res.unreadCount);
          }
        },
        error: () => {
          // Ne bloque pas l'ouverture du panneau
        },
      });
    }
  }

  protected openProfileModal(): void {
    this.notificationsOpen.set(false);
    this.profileSubmitted.set(false);
    this.profileError.set(null);
    const me = this.currentUser();
    if (me) {
      this.profileForm.reset({
        firstName: me.firstName,
        lastName: me.lastName,
        phone: me.phone,
        gender: me.gender === 'FEMALE' ? 'FEMALE' : 'MALE',
      });
    }
    this.profileModalOpen.set(true);
  }

  protected closeProfileModal(): void {
    this.profileModalOpen.set(false);
    this.profileError.set(null);
  }

  protected isProfileInvalid(name: 'firstName' | 'lastName' | 'phone' | 'gender'): boolean {
    return shouldDisplayControlError(
      this.profileForm.controls[name],
      this.profileSubmitted(),
    );
  }

  protected saveAdminProfile(): void {
    this.profileSubmitted.set(true);
    this.profileError.set(null);

    if (this.profileForm.invalid) {
      markFormGroupTouched(this.profileForm);
      return;
    }

    const raw = this.profileForm.getRawValue();
    this.profileSaving.set(true);

    this.usersService
      .updateMyProfile({
        firstName: raw.firstName.trim(),
        lastName: raw.lastName.trim(),
        phone: raw.phone.trim(),
        gender: raw.gender,
      })
      .subscribe({
        next: (updated) => {
          this.profileSaving.set(false);
          this.authService.updateCurrentUserSnapshot(updated);
          this.closeProfileModal();
          this.notificationService.success('Votre profil administrateur a été mis à jour.');
        },
        error: (err: unknown) => {
          this.profileSaving.set(false);
          this.profileError.set(extractUserErrorMessage(err));
        },
      });
  }

  protected onGlobalSearchSubmit(event: Event): void {
    event.preventDefault();
    const query = this.globalSearchControl.value.trim();
    void this.router.navigate(['/utilisateurs'], {
      queryParams: query ? { search: query } : {},
    });
    this.closeMobileMenu();
  }

  protected markAsRead(item: NotificationItem): void {
    if (item.isRead) {
      return;
    }
    this.dashboardService.markNotificationAsRead(item.id).subscribe({
      next: () => {
        this.notifications.update((items) =>
          items.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)),
        );
        this.unreadCount.update((c) => Math.max(0, c - 1));
      },
      error: () => {
        // Erreur déjà notifiée par ErrorInterceptor
      },
    });
  }

  protected async onLogout(): Promise<void> {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Déconnexion',
      message: 'Souhaitez-vous vraiment fermer votre session administrateur ?',
      confirmLabel: 'Se déconnecter',
      cancelLabel: 'Annuler',
      tone: 'primary',
    });

    if (!confirmed) {
      return;
    }

    this.authService.logout().subscribe({
      error: () => {
        // Session nettoyée côté service
      },
    });
  }

  private loadNotifications(): void {
    this.dashboardService.getMyNotifications(1, 15).subscribe({
      next: (res) => {
        this.notifications.set(res.items);
        this.unreadCount.set(res.unreadCount);
      },
      error: () => {
        // Ne bloque pas l'affichage du layout si le chargement secondaire échoue
      },
    });
  }
}
