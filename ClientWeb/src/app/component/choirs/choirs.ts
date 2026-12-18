import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ChoirsService } from '../../services/choirs.service';
import { UsersService } from '../../services/users.service';
import { RolesProfilesService } from '../../services/roles-profiles.service';
import { MembershipsService } from '../../services/memberships.service';
import { NotificationService } from '../../services/notification.service';
import {
  AdminChoirSummary,
  CustomProfileItem,
} from '../../_interfaces/choir-admin.interface';
import { AdminUserListItem } from '../../_interfaces/user.interface';
import { ChoirRole, MembershipStatus } from '../../_interfaces/auth.interface';
import { extractUserErrorMessage } from '../../interceptors/error.interceptor';
import { CustomValidators } from '../../shared/validators/custom-validators';
import { markFormGroupTouched, shouldDisplayControlError } from '../../shared/utils/form-error.util';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state';
import { FormErrorComponent } from '../../shared/components/form-error/form-error';

@Component({
  selector: 'app-choirs',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    StatusBadgeComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    FormErrorComponent,
  ],
  templateUrl: './choirs.html',
  styleUrl: './choirs.scss',
})
export class ChoirsComponent implements OnInit {
  private readonly choirsService = inject(ChoirsService);
  private readonly usersService = inject(UsersService);
  private readonly rolesProfilesService = inject(RolesProfilesService);
  private readonly membershipsService = inject(MembershipsService);
  private readonly notificationService = inject(NotificationService);
  private readonly fb = inject(FormBuilder);

  protected readonly choirs = signal<AdminChoirSummary[]>([]);
  protected readonly loadError = signal<string | null>(null);
  protected readonly activeUsers = signal<AdminUserListItem[]>([]);
  protected readonly choirProfiles = signal<CustomProfileItem[]>([]);

  protected readonly editingChoir = signal<AdminChoirSummary | null>(null);
  protected readonly editSubmitted = signal(false);
  protected readonly editSaving = signal(false);
  protected readonly editError = signal<string | null>(null);

  protected readonly presidentChoir = signal<AdminChoirSummary | null>(null);
  protected readonly presidentSubmitted = signal(false);
  protected readonly presidentSaving = signal(false);
  protected readonly presidentError = signal<string | null>(null);

  protected readonly assignChoir = signal<AdminChoirSummary | null>(null);
  protected readonly assignSubmitted = signal(false);
  protected readonly assignSaving = signal(false);
  protected readonly assignError = signal<string | null>(null);

  protected readonly editForm = this.fb.nonNullable.group({
    name: [
      '',
      [
        CustomValidators.requiredField('Le nom de la chorale'),
        CustomValidators.minChars(2, 'Le nom de la chorale'),
        CustomValidators.maxChars(100, 'Le nom de la chorale'),
      ],
    ],
    description: ['', [CustomValidators.maxChars(500, 'La description')]],
    isActive: [true],
  });

  protected readonly presidentForm = this.fb.nonNullable.group({
    userId: ['', [CustomValidators.requiredField("L'utilisateur à nommer président")]],
  });

  protected readonly assignForm = this.fb.nonNullable.group({
    userId: ['', [CustomValidators.requiredField("L'utilisateur")]],
    role: ['MEMBER' as ChoirRole, [CustomValidators.requiredField('Le rôle')]],
    profileId: [''],
    status: ['ACTIVE' as MembershipStatus, [CustomValidators.requiredField('Le statut')]],
    voicePart: ['', [CustomValidators.maxChars(60, 'Le pupitre')]],
  });

  ngOnInit(): void {
    this.loadChoirs();
    this.loadActiveUsers();
  }

  protected loadChoirs(): void {
    this.loadError.set(null);
    this.choirsService.listChoirs().subscribe({
      next: (items) => this.choirs.set(items),
      error: (err: unknown) => this.loadError.set(extractUserErrorMessage(err)),
    });
  }

  protected openEditChoir(choir: AdminChoirSummary): void {
    this.editingChoir.set(choir);
    this.editSubmitted.set(false);
    this.editError.set(null);
    this.editForm.reset({
      name: choir.name,
      description: choir.description ?? '',
      isActive: choir.isActive,
    });
  }

  protected closeEditChoir(): void {
    this.editingChoir.set(null);
  }

  protected isEditInvalid(controlName: 'name' | 'description'): boolean {
    return shouldDisplayControlError(
      this.editForm.controls[controlName],
      this.editSubmitted(),
    );
  }

  protected submitEditChoir(): void {
    const target = this.editingChoir();
    if (!target) return;

    this.editSubmitted.set(true);
    this.editError.set(null);
    if (this.editForm.invalid) {
      markFormGroupTouched(this.editForm);
      return;
    }

    const raw = this.editForm.getRawValue();
    this.editSaving.set(true);

    this.choirsService
      .updateChoir(target.id, {
        name: raw.name.trim(),
        description: raw.description.trim() || undefined,
        isActive: raw.isActive,
      })
      .subscribe({
        next: () => {
          this.editSaving.set(false);
          this.closeEditChoir();
          this.notificationService.success(`La chorale ${raw.name.trim()} a été mise à jour.`);
          this.loadChoirs();
        },
        error: (err: unknown) => {
          this.editSaving.set(false);
          this.editError.set(extractUserErrorMessage(err));
        },
      });
  }

  protected openPresidentModal(choir: AdminChoirSummary): void {
    this.presidentChoir.set(choir);
    this.presidentSubmitted.set(false);
    this.presidentError.set(null);
    this.presidentForm.reset({ userId: '' });
  }

  protected closePresidentModal(): void {
    this.presidentChoir.set(null);
  }

  protected isPresidentInvalid(): boolean {
    return shouldDisplayControlError(
      this.presidentForm.controls.userId,
      this.presidentSubmitted(),
    );
  }

  protected submitPresident(): void {
    const target = this.presidentChoir();
    if (!target) return;

    this.presidentSubmitted.set(true);
    this.presidentError.set(null);
    if (this.presidentForm.invalid) {
      markFormGroupTouched(this.presidentForm);
      return;
    }

    this.presidentSaving.set(true);
    this.choirsService
      .assignPresident(target.id, { userId: this.presidentForm.getRawValue().userId })
      .subscribe({
        next: () => {
          this.presidentSaving.set(false);
          this.closePresidentModal();
          this.notificationService.success(
            `Le nouveau président de la chorale ${target.name} a été nommé.`,
          );
          this.loadChoirs();
        },
        error: (err: unknown) => {
          this.presidentSaving.set(false);
          this.presidentError.set(extractUserErrorMessage(err));
        },
      });
  }

  protected openAssignMemberModal(choir: AdminChoirSummary): void {
    this.assignChoir.set(choir);
    this.assignSubmitted.set(false);
    this.assignError.set(null);
    this.assignForm.reset({
      userId: '',
      role: 'MEMBER',
      profileId: '',
      status: 'ACTIVE',
      voicePart: '',
    });

    this.rolesProfilesService.listProfiles(choir.id).subscribe({
      next: (profiles) => this.choirProfiles.set(profiles.filter((p) => p.isActive)),
      error: () => this.choirProfiles.set([]),
    });
  }

  protected closeAssignMemberModal(): void {
    this.assignChoir.set(null);
  }

  protected isAssignInvalid(controlName: 'userId' | 'role' | 'status' | 'voicePart'): boolean {
    return shouldDisplayControlError(
      this.assignForm.controls[controlName],
      this.assignSubmitted(),
    );
  }

  protected submitAssignMember(): void {
    const target = this.assignChoir();
    if (!target) return;

    this.assignSubmitted.set(true);
    this.assignError.set(null);
    if (this.assignForm.invalid) {
      markFormGroupTouched(this.assignForm);
      return;
    }

    const raw = this.assignForm.getRawValue();
    this.assignSaving.set(true);

    this.membershipsService
      .upsertChoirMembership(target.id, {
        userId: raw.userId,
        role: raw.role,
        profileId: raw.profileId || null,
        status: raw.status,
        voicePart: raw.voicePart.trim() || undefined,
      })
      .subscribe({
        next: () => {
          this.assignSaving.set(false);
          this.closeAssignMemberModal();
          this.notificationService.success(
            `L’appartenance dans la chorale ${target.name} a été enregistrée.`,
          );
          this.loadChoirs();
        },
        error: (err: unknown) => {
          this.assignSaving.set(false);
          this.assignError.set(extractUserErrorMessage(err));
        },
      });
  }

  private loadActiveUsers(): void {
    this.usersService.listUsers({ page: 1, limit: 100, status: 'ACTIVE' }).subscribe({
      next: (res) => this.activeUsers.set(res.items),
      error: () => {
        // Erreur déjà remontée par ErrorInterceptor si bloquante
      },
    });
  }
}
