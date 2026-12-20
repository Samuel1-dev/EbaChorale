import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Subject, catchError, debounceTime, distinctUntilChanged, map, merge, of, switchMap } from 'rxjs';
import { MembershipsService } from '../../services/memberships.service';
import { ChoirsService } from '../../services/choirs.service';
import { RolesProfilesService } from '../../services/roles-profiles.service';
import { NotificationService } from '../../services/notification.service';
import { ConfirmDialogService } from '../../services/confirm-dialog.service';
import {
  AdminChoirSummary,
  AdminMembershipItem,
  CustomProfileItem,
} from '../../_interfaces/choir-admin.interface';
import { ChoirRole, MembershipStatus } from '../../_interfaces/auth.interface';
import { PERMISSION_LABELS } from '../../config/error-messages.config';
import { extractUserErrorMessage } from '../../interceptors/error.interceptor';
import { CustomValidators } from '../../shared/validators/custom-validators';
import { markFormGroupTouched, shouldDisplayControlError } from '../../shared/utils/form-error.util';
import { ChoirRoleLabelPipe, MembershipStatusLabelPipe } from '../../shared/pipes/french-labels.pipe';
import { BadgeVariant, StatusBadgeComponent } from '../../shared/components/status-badge/status-badge';
import { PaginationComponent } from '../../shared/components/pagination/pagination';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state';
import { FormErrorComponent } from '../../shared/components/form-error/form-error';

@Component({
  selector: 'app-memberships',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ChoirRoleLabelPipe,
    MembershipStatusLabelPipe,
    StatusBadgeComponent,
    PaginationComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    FormErrorComponent,
  ],
  templateUrl: './memberships.html',
  styleUrl: './memberships.scss',
})
export class MembershipsComponent implements OnInit {
  private readonly membershipsService = inject(MembershipsService);
  private readonly choirsService = inject(ChoirsService);
  private readonly rolesProfilesService = inject(RolesProfilesService);
  private readonly notificationService = inject(NotificationService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reloadPage$ = new Subject<number>();

  protected readonly choirs = signal<AdminChoirSummary[]>([]);
  protected readonly memberships = signal<AdminMembershipItem[]>([]);
  protected readonly loadError = signal<string | null>(null);
  protected readonly page = signal(1);
  protected readonly totalPages = signal(1);
  protected readonly totalItems = signal(0);

  protected readonly modalProfiles = signal<CustomProfileItem[]>([]);
  protected readonly availablePermissions = signal<string[]>(Object.keys(PERMISSION_LABELS));
  protected readonly permissionLabels = PERMISSION_LABELS;

  protected readonly approvingItem = signal<AdminMembershipItem | null>(null);
  protected readonly rejectingItem = signal<AdminMembershipItem | null>(null);
  protected readonly editingItem = signal<AdminMembershipItem | null>(null);
  protected readonly permissionsItem = signal<AdminMembershipItem | null>(null);

  protected readonly modalSubmitted = signal(false);
  protected readonly modalSaving = signal(false);
  protected readonly modalError = signal<string | null>(null);

  protected readonly grantedPerms = signal<Set<string>>(new Set());
  protected readonly revokedPerms = signal<Set<string>>(new Set());

  protected readonly filterForm = this.fb.nonNullable.group({
    search: [''],
    choirId: [''],
    status: ['' as MembershipStatus | ''],
  });

  protected readonly approveForm = this.fb.nonNullable.group({
    role: ['MEMBER' as ChoirRole, [CustomValidators.requiredField('Le rôle')]],
    profileId: [''],
  });

  protected readonly rejectForm = this.fb.nonNullable.group({
    reason: ['', [CustomValidators.maxChars(300, 'Le motif du refus')]],
  });

  protected readonly editMemberForm = this.fb.nonNullable.group({
    role: ['MEMBER' as ChoirRole, [CustomValidators.requiredField('Le rôle')]],
    profileId: [''],
    status: ['ACTIVE' as MembershipStatus, [CustomValidators.requiredField('Le statut')]],
    voicePart: ['', [CustomValidators.maxChars(60, 'Le pupitre')]],
  });

  ngOnInit(): void {
    this.choirsService.listChoirs().subscribe({
      next: (items) => this.choirs.set(items),
      error: () => {
        // Erreur remontée si besoin
      },
    });

    const searchChanges$ = this.filterForm.controls.search.valueChanges.pipe(
      map((val) => val.trim()),
      debounceTime(250),
      distinctUntilChanged(),
      map(() => 1),
    );

    const choirChanges$ = this.filterForm.controls.choirId.valueChanges.pipe(
      distinctUntilChanged(),
      map(() => 1),
    );

    const statusChanges$ = this.filterForm.controls.status.valueChanges.pipe(
      distinctUntilChanged(),
      map(() => 1),
    );

    merge(this.reloadPage$, searchChanges$, choirChanges$, statusChanges$)
      .pipe(
        switchMap((targetPage) => {
          this.loadError.set(null);
          const raw = this.filterForm.getRawValue();
          return this.membershipsService
            .listMembershipRequests({
              page: targetPage,
              limit: 15,
              search: raw.search,
              choirId: raw.choirId || undefined,
              status: raw.status,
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
        this.memberships.set(res.items);
        this.page.set(res.meta.page);
        this.totalPages.set(res.meta.totalPages);
        this.totalItems.set(res.meta.total);
      });

    this.loadMemberships(1);
  }

  protected loadMemberships(targetPage = 1): void {
    this.reloadPage$.next(targetPage);
  }

  protected applyFilters(event: Event): void {
    event.preventDefault();
    this.loadMemberships(1);
  }

  protected resetFilters(): void {
    this.filterForm.reset({ search: '', choirId: '', status: '' }, { emitEvent: false });
    this.loadMemberships(1);
  }

  protected getStatusVariant(status: MembershipStatus): BadgeVariant {
    switch (status) {
      case 'ACTIVE':
        return 'success';
      case 'PENDING':
        return 'warning';
      case 'REJECTED':
      case 'SUSPENDED':
        return 'danger';
      case 'LEFT':
        return 'neutral';
    }
  }

  protected openApproveModal(item: AdminMembershipItem): void {
    this.approvingItem.set(item);
    this.modalSubmitted.set(false);
    this.modalError.set(null);
    this.approveForm.reset({
      role: item.role,
      profileId: item.profileId ?? '',
    });
    this.loadChoirProfiles(item.choirId);
  }

  protected openRejectModal(item: AdminMembershipItem): void {
    this.rejectingItem.set(item);
    this.modalSubmitted.set(false);
    this.modalError.set(null);
    this.rejectForm.reset({ reason: '' });
  }

  protected openEditMemberModal(item: AdminMembershipItem): void {
    this.editingItem.set(item);
    this.modalSubmitted.set(false);
    this.modalError.set(null);
    this.editMemberForm.reset({
      role: item.role,
      profileId: item.profileId ?? '',
      status: item.status,
      voicePart: item.voicePart ?? '',
    });
    this.loadChoirProfiles(item.choirId);
  }

  protected openPermissionsModal(item: AdminMembershipItem): void {
    this.permissionsItem.set(item);
    this.modalError.set(null);
    const grant = new Set<string>();
    const revoke = new Set<string>();
    for (const ov of item.permissionOverrides ?? []) {
      if (ov.isGranted) grant.add(ov.permission);
      else revoke.add(ov.permission);
    }
    this.grantedPerms.set(grant);
    this.revokedPerms.set(revoke);

    this.rolesProfilesService.getChoirRoles(item.choirId).subscribe({
      next: (res) => {
        if (res.availablePermissions.length > 0) {
          this.availablePermissions.set(res.availablePermissions);
        }
      },
      error: () => {
        // Conserve la liste statique PERMISSION_LABELS en repli
      },
    });
  }

  protected closeModals(): void {
    this.approvingItem.set(null);
    this.rejectingItem.set(null);
    this.editingItem.set(null);
    this.permissionsItem.set(null);
    this.modalError.set(null);
  }

  protected isRejectInvalid(): boolean {
    return shouldDisplayControlError(
      this.rejectForm.controls.reason,
      this.modalSubmitted(),
    );
  }

  protected isEditVoiceInvalid(): boolean {
    return shouldDisplayControlError(
      this.editMemberForm.controls.voicePart,
      this.modalSubmitted(),
    );
  }

  protected submitApprove(): void {
    const target = this.approvingItem();
    if (!target) return;

    this.modalSubmitted.set(true);
    this.modalError.set(null);
    if (this.approveForm.invalid) {
      markFormGroupTouched(this.approveForm);
      return;
    }

    const { role, profileId } = this.approveForm.getRawValue();
    this.modalSaving.set(true);

    this.membershipsService
      .approveMembership(target.choirId, target.id, role, profileId || undefined)
      .subscribe({
        next: () => {
          this.modalSaving.set(false);
          this.closeModals();
          this.notificationService.success(
            `La demande de ${target.memberNameSnapshot} a été approuvée.`,
          );
          this.loadMemberships(this.page());
        },
        error: (err: unknown) => {
          this.modalSaving.set(false);
          this.modalError.set(extractUserErrorMessage(err));
        },
      });
  }

  protected submitReject(): void {
    const target = this.rejectingItem();
    if (!target) return;

    this.modalSubmitted.set(true);
    this.modalError.set(null);
    if (this.rejectForm.invalid) {
      markFormGroupTouched(this.rejectForm);
      return;
    }

    const { reason } = this.rejectForm.getRawValue();
    this.modalSaving.set(true);

    this.membershipsService
      .rejectMembership(target.choirId, target.id, reason.trim() || undefined)
      .subscribe({
        next: () => {
          this.modalSaving.set(false);
          this.closeModals();
          this.notificationService.success(
            `La demande de ${target.memberNameSnapshot} a été refusée.`,
          );
          this.loadMemberships(this.page());
        },
        error: (err: unknown) => {
          this.modalSaving.set(false);
          this.modalError.set(extractUserErrorMessage(err));
        },
      });
  }

  protected submitEditMember(): void {
    const target = this.editingItem();
    if (!target) return;

    this.modalSubmitted.set(true);
    this.modalError.set(null);
    if (this.editMemberForm.invalid) {
      markFormGroupTouched(this.editMemberForm);
      return;
    }

    const raw = this.editMemberForm.getRawValue();
    this.modalSaving.set(true);

    this.membershipsService
      .updateChoirMembership(target.choirId, target.id, {
        role: raw.role,
        profileId: raw.profileId || null,
        status: raw.status,
        voicePart: raw.voicePart.trim() || undefined,
      })
      .subscribe({
        next: () => {
          this.modalSaving.set(false);
          this.closeModals();
          this.notificationService.success('Appartenance mise à jour avec succès.');
          this.loadMemberships(this.page());
        },
        error: (err: unknown) => {
          this.modalSaving.set(false);
          this.modalError.set(extractUserErrorMessage(err));
        },
      });
  }

  protected getOverrideState(permission: string): 'inherit' | 'grant' | 'revoke' {
    if (this.grantedPerms().has(permission)) return 'grant';
    if (this.revokedPerms().has(permission)) return 'revoke';
    return 'inherit';
  }

  protected setOverrideState(permission: string, state: 'inherit' | 'grant' | 'revoke'): void {
    const grant = new Set(this.grantedPerms());
    const revoke = new Set(this.revokedPerms());
    grant.delete(permission);
    revoke.delete(permission);
    if (state === 'grant') grant.add(permission);
    if (state === 'revoke') revoke.add(permission);
    this.grantedPerms.set(grant);
    this.revokedPerms.set(revoke);
  }

  protected submitPermissions(resetToRole = false): void {
    const target = this.permissionsItem();
    if (!target) return;

    this.modalSaving.set(true);
    this.modalError.set(null);

    this.membershipsService
      .updateMemberPermissions(target.choirId, target.id, {
        resetToRole,
        grant: resetToRole ? [] : Array.from(this.grantedPerms()),
        revoke: resetToRole ? [] : Array.from(this.revokedPerms()),
      })
      .subscribe({
        next: () => {
          this.modalSaving.set(false);
          this.closeModals();
          this.notificationService.success(
            resetToRole
              ? 'Les permissions du membre ont été réinitialisées selon son rôle.'
              : 'Les permissions individuelles ont été enregistrées.',
          );
          this.loadMemberships(this.page());
        },
        error: (err: unknown) => {
          this.modalSaving.set(false);
          this.modalError.set(extractUserErrorMessage(err));
        },
      });
  }

  protected choirHasOtherPresident(choirId: string, currentMembershipId?: string): boolean {
    const choir = this.choirs().find((c) => c.id === choirId);
    const activePresident = choir?.memberships?.[0];
    if (!activePresident) {
      return false;
    }
    return activePresident.id !== currentMembershipId;
  }

  protected async removeMembership(item: AdminMembershipItem): Promise<void> {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Retirer de la chorale',
      message: `Voulez-vous vraiment retirer ${item.memberNameSnapshot} de la chorale ${item.choir?.name || ''} ? Son historique (présences, cotisations) sera conservé.`,
      confirmLabel: 'Retirer de la chorale',
      cancelLabel: 'Annuler',
      tone: 'danger',
    });

    if (!confirmed) {
      return;
    }

    this.membershipsService.removeChoirMembership(item.choirId, item.id).subscribe({
      next: () => {
        this.notificationService.success(
          `${item.memberNameSnapshot} a été retiré(e) de la chorale.`,
        );
        this.choirsService.listChoirs().subscribe({
          next: (items) => this.choirs.set(items),
          error: () => {
            // Non bloquant
          },
        });
        this.loadMemberships(this.page());
      },
      error: () => {
        // Notifié par ErrorInterceptor
      },
    });
  }

  private loadChoirProfiles(choirId: string): void {
    this.rolesProfilesService.listProfiles(choirId).subscribe({
      next: (profiles) => this.modalProfiles.set(profiles.filter((p) => p.isActive)),
      error: () => this.modalProfiles.set([]),
    });
  }
}
