import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Subject, catchError, debounceTime, distinctUntilChanged, map, merge, of, switchMap } from 'rxjs';
import { UsersService } from '../../services/users.service';
import { NotificationService } from '../../services/notification.service';
import { ConfirmDialogService } from '../../services/confirm-dialog.service';
import { AdminUserListItem } from '../../_interfaces/user.interface';
import { UserStatus } from '../../_interfaces/auth.interface';
import { extractUserErrorMessage } from '../../interceptors/error.interceptor';
import { ChoirRoleLabelPipe, UserStatusLabelPipe } from '../../shared/pipes/french-labels.pipe';
import { BadgeVariant, StatusBadgeComponent } from '../../shared/components/status-badge/status-badge';
import { PaginationComponent } from '../../shared/components/pagination/pagination';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state';

@Component({
  selector: 'app-users',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ChoirRoleLabelPipe,
    UserStatusLabelPipe,
    StatusBadgeComponent,
    PaginationComponent,
    EmptyStateComponent,
    ErrorStateComponent,
  ],
  templateUrl: './users.html',
  styleUrl: './users.scss',
})
export class UsersComponent implements OnInit {
  private readonly usersService = inject(UsersService);
  private readonly notificationService = inject(NotificationService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reloadPage$ = new Subject<number>();

  protected readonly users = signal<AdminUserListItem[]>([]);
  protected readonly loadError = signal<string | null>(null);
  protected readonly page = signal(1);
  protected readonly totalPages = signal(1);
  protected readonly totalItems = signal(0);

  protected readonly filterForm = this.fb.nonNullable.group({
    search: [''],
    status: ['' as UserStatus | ''],
  });

  ngOnInit(): void {
    const initialSearch = this.route.snapshot.queryParamMap.get('search') ?? '';
    if (initialSearch) {
      this.filterForm.patchValue({ search: initialSearch }, { emitEvent: false });
    }

    const searchChanges$ = this.filterForm.controls.search.valueChanges.pipe(
      map((val) => val.trim()),
      debounceTime(250),
      distinctUntilChanged(),
      map(() => 1),
    );

    const statusChanges$ = this.filterForm.controls.status.valueChanges.pipe(
      distinctUntilChanged(),
      map(() => 1),
    );

    merge(this.reloadPage$, searchChanges$, statusChanges$)
      .pipe(
        switchMap((targetPage) => {
          this.loadError.set(null);
          const { search, status } = this.filterForm.getRawValue();
          return this.usersService
            .listUsers({
              page: targetPage,
              limit: 15,
              search,
              status,
            })
            .pipe(
              catchError((err: unknown) => {
                this.loadError.set(extractUserErrorMessage(err));
                return of(null);
              }),
            );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((res) => {
        if (!res) return;
        this.users.set(res.items);
        this.page.set(res.meta.page);
        this.totalPages.set(res.meta.totalPages);
        this.totalItems.set(res.meta.total);
      });

    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const nextSearch = params.get('search') ?? '';
        if (this.filterForm.controls.search.value !== nextSearch) {
          this.filterForm.patchValue({ search: nextSearch }, { emitEvent: false });
          this.loadUsers(1);
        }
      });

    this.loadUsers(1);
  }

  protected loadUsers(targetPage = 1): void {
    this.reloadPage$.next(targetPage);
  }

  protected applyFilters(event: Event): void {
    event.preventDefault();
    this.loadUsers(1);
  }

  protected resetFilters(): void {
    this.filterForm.reset({ search: '', status: '' }, { emitEvent: false });
    this.loadUsers(1);
  }

  protected getStatusVariant(status: UserStatus): BadgeVariant {
    switch (status) {
      case 'ACTIVE':
        return 'success';
      case 'PENDING_VERIFICATION':
        return 'warning';
      case 'DISABLED':
        return 'danger';
    }
  }

  protected getInitials(user: AdminUserListItem): string {
    const f = user.firstName.trim().charAt(0).toUpperCase();
    const l = user.lastName.trim().charAt(0).toUpperCase();
    return `${f}${l}` || 'US';
  }

  protected async toggleStatus(user: AdminUserListItem): Promise<void> {
    if (user.isSuperAdmin) {
      return;
    }

    const nextStatus: 'ACTIVE' | 'DISABLED' =
      user.status === 'DISABLED' ? 'ACTIVE' : 'DISABLED';
    const actionLabel = nextStatus === 'ACTIVE' ? 'Activer' : 'Désactiver';

    const confirmed = await this.confirmDialog.confirm({
      title: `${actionLabel} le compte`,
      message:
        nextStatus === 'ACTIVE'
          ? `Confirmez-vous l’activation du compte de ${user.firstName} ${user.lastName} ?`
          : `Confirmez-vous la désactivation du compte de ${user.firstName} ${user.lastName} ? Ses sessions actives seront révoquées.`,
      confirmLabel: actionLabel,
      cancelLabel: 'Annuler',
      tone: nextStatus === 'DISABLED' ? 'danger' : 'primary',
    });

    if (!confirmed) {
      return;
    }

    this.usersService.updateUserStatus(user.id, { status: nextStatus }).subscribe({
      next: () => {
        this.notificationService.success(
          `Compte ${nextStatus === 'ACTIVE' ? 'activé' : 'désactivé'} avec succès.`,
        );
        this.loadUsers(this.page());
      },
      error: () => {
        // Notifié par ErrorInterceptor
      },
    });
  }

  protected async deleteUser(user: AdminUserListItem): Promise<void> {
    if (user.isSuperAdmin) {
      return;
    }

    const confirmed = await this.confirmDialog.confirm({
      title: 'Suppression définitive',
      message: `Voulez-vous supprimer définitivement le compte de ${user.firstName} ${user.lastName} ? Cette opération est irréversible.`,
      confirmLabel: 'Supprimer définitivement',
      cancelLabel: 'Annuler',
      tone: 'danger',
    });

    if (!confirmed) {
      return;
    }

    this.usersService.deleteUser(user.id).subscribe({
      next: () => {
        this.notificationService.success('Le compte utilisateur a été supprimé.');
        this.loadUsers(this.page());
      },
      error: () => {
        // Notifié par ErrorInterceptor
      },
    });
  }
}
