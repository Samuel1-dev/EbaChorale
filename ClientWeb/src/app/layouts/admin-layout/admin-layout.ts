import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { AdminDashboardService } from '../../services/admin-dashboard.service';
import { ConfirmDialogService } from '../../services/confirm-dialog.service';
import { NotificationItem } from '../../_interfaces/audit-notification.interface';

interface NavItem {
  label: string;
  route: string;
  icon: 'dashboard' | 'users' | 'choirs' | 'memberships' | 'roles' | 'logs' | 'settings';
}

@Component({
  selector: 'app-admin-layout',
  imports: [CommonModule, ReactiveFormsModule, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.scss',
})
export class AdminLayoutComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly dashboardService = inject(AdminDashboardService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly router = inject(Router);

  protected readonly sidebarCollapsed = signal(false);
  protected readonly mobileMenuOpen = signal(false);
  protected readonly notificationsOpen = signal(false);
  protected readonly notifications = signal<NotificationItem[]>([]);
  protected readonly unreadCount = signal(0);
  protected readonly globalSearchControl = new FormControl('', { nonNullable: true });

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
    { label: 'Rôles & Profils', route: '/roles-profils', icon: 'roles' },
    { label: 'Journaux d’audit', route: '/journaux', icon: 'logs' },
  ];

  protected readonly supportNavItems: NavItem[] = [
    { label: 'Paramètres', route: '/parametres', icon: 'settings' },
  ];

  ngOnInit(): void {
    this.loadNotifications();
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
      this.loadNotifications();
    }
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
    this.dashboardService.getMyNotifications(1, 8).subscribe({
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
