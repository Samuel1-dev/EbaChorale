import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ChoirsService } from '../../services/choirs.service';
import { RolesProfilesService } from '../../services/roles-profiles.service';
import { NotificationService } from '../../services/notification.service';
import { ConfirmDialogService } from '../../services/confirm-dialog.service';
import {
  AdminChoirSummary,
  CustomProfileItem,
  StandardRoleEntry,
} from '../../_interfaces/choir-admin.interface';
import { ChoirRole } from '../../_interfaces/auth.interface';
import { PERMISSION_LABELS } from '../../config/error-messages.config';
import { extractUserErrorMessage } from '../../interceptors/error.interceptor';
import { CustomValidators } from '../../shared/validators/custom-validators';
import { markFormGroupTouched, shouldDisplayControlError } from '../../shared/utils/form-error.util';
import { ChoirRoleLabelPipe } from '../../shared/pipes/french-labels.pipe';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state';
import { FormErrorComponent } from '../../shared/components/form-error/form-error';

@Component({
  selector: 'app-roles-profiles',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ChoirRoleLabelPipe,
    StatusBadgeComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    FormErrorComponent,
  ],
  templateUrl: './roles-profiles.html',
  styleUrl: './roles-profiles.scss',
})
export class RolesProfilesComponent implements OnInit {
  private readonly choirsService = inject(ChoirsService);
  private readonly rolesProfilesService = inject(RolesProfilesService);
  private readonly notificationService = inject(NotificationService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly fb = inject(FormBuilder);

  protected readonly choirs = signal<AdminChoirSummary[]>([]);
  protected readonly selectedChoirId = signal<string>('');
  protected readonly standardRoles = signal<StandardRoleEntry[]>([]);
  protected readonly customProfiles = signal<CustomProfileItem[]>([]);
  protected readonly availablePermissions = signal<string[]>(Object.keys(PERMISSION_LABELS));
  protected readonly permissionLabels = PERMISSION_LABELS;
  protected readonly loadError = signal<string | null>(null);

  protected readonly editingRoleEntry = signal<StandardRoleEntry | null>(null);
  protected readonly selectedRolePerms = signal<Set<string>>(new Set());
  protected readonly roleSaving = signal(false);
  protected readonly roleError = signal<string | null>(null);

  protected readonly profileModalOpen = signal(false);
  protected readonly editingProfile = signal<CustomProfileItem | null>(null);
  protected readonly selectedProfilePerms = signal<Set<string>>(new Set());
  protected readonly profileSubmitted = signal(false);
  protected readonly profileSaving = signal(false);
  protected readonly profileError = signal<string | null>(null);

  protected readonly profileForm = this.fb.nonNullable.group({
    choirId: [''],
    code: [
      '',
      [
        CustomValidators.requiredField('Le code du profil'),
        CustomValidators.profileCodeFormat(),
      ],
    ],
    name: [
      '',
      [
        CustomValidators.requiredField('Le nom du profil'),
        CustomValidators.minChars(2, 'Le nom du profil'),
        CustomValidators.maxChars(80, 'Le nom du profil'),
      ],
    ],
    description: ['', [CustomValidators.maxChars(300, 'La description')]],
    baseRole: ['MEMBER' as ChoirRole, [CustomValidators.requiredField('Le rôle de base')]],
    isActive: [true],
  });

  ngOnInit(): void {
    this.choirsService.listChoirs().subscribe({
      next: (items) => {
        this.choirs.set(items);
        if (items.length > 0) {
          this.selectChoir(items[0].id);
        }
      },
      error: (err: unknown) => this.loadError.set(extractUserErrorMessage(err)),
    });
  }

  protected selectChoir(choirId: string): void {
    if (!choirId) return;
    this.selectedChoirId.set(choirId);
    this.loadChoirConfiguration(choirId);
  }

  protected loadChoirConfiguration(choirId: string): void {
    this.loadError.set(null);
    this.rolesProfilesService.getChoirRoles(choirId).subscribe({
      next: (res) => {
        this.standardRoles.set(res.standardRoles);
        this.customProfiles.set(res.customProfiles);
        if (res.availablePermissions.length > 0) {
          this.availablePermissions.set(res.availablePermissions);
        }
      },
      error: (err: unknown) => this.loadError.set(extractUserErrorMessage(err)),
    });
  }

  protected openEditRole(entry: StandardRoleEntry): void {
    this.editingRoleEntry.set(entry);
    this.selectedRolePerms.set(new Set(entry.permissions));
    this.roleError.set(null);
  }

  protected closeEditRole(): void {
    this.editingRoleEntry.set(null);
  }

  protected toggleRolePermission(permission: string): void {
    const updated = new Set(this.selectedRolePerms());
    if (updated.has(permission)) updated.delete(permission);
    else updated.add(permission);
    this.selectedRolePerms.set(updated);
  }

  protected saveRolePermissions(): void {
    const entry = this.editingRoleEntry();
    const choirId = this.selectedChoirId();
    if (!entry || !choirId) return;

    this.roleSaving.set(true);
    this.roleError.set(null);

    this.rolesProfilesService
      .updateChoirRolePermissions(
        choirId,
        entry.role,
        Array.from(this.selectedRolePerms()),
      )
      .subscribe({
        next: () => {
          this.roleSaving.set(false);
          this.closeEditRole();
          this.notificationService.success('Les permissions du rôle ont été mises à jour.');
          this.loadChoirConfiguration(choirId);
        },
        error: (err: unknown) => {
          this.roleSaving.set(false);
          this.roleError.set(extractUserErrorMessage(err));
        },
      });
  }

  protected openCreateProfileModal(): void {
    this.editingProfile.set(null);
    this.profileModalOpen.set(true);
    this.profileSubmitted.set(false);
    this.profileError.set(null);
    this.selectedProfilePerms.set(new Set(['CHOIR_READ', 'MEMBER_READ', 'MUSIC_READ']));
    this.profileForm.controls.code.enable();
    this.profileForm.reset({
      choirId: this.selectedChoirId(),
      code: '',
      name: '',
      description: '',
      baseRole: 'MEMBER',
      isActive: true,
    });
  }

  protected openEditProfileModal(profile: CustomProfileItem): void {
    this.editingProfile.set(profile);
    this.profileModalOpen.set(true);
    this.profileSubmitted.set(false);
    this.profileError.set(null);
    this.selectedProfilePerms.set(new Set(profile.permissions));
    this.profileForm.reset({
      choirId: profile.choirId ?? '',
      code: profile.code,
      name: profile.name,
      description: profile.description ?? '',
      baseRole: profile.baseRole,
      isActive: profile.isActive,
    });
    this.profileForm.controls.code.disable();
  }

  protected closeProfileModal(): void {
    this.profileModalOpen.set(false);
    this.editingProfile.set(null);
  }

  protected toggleProfilePermission(permission: string): void {
    const updated = new Set(this.selectedProfilePerms());
    if (updated.has(permission)) updated.delete(permission);
    else updated.add(permission);
    this.selectedProfilePerms.set(updated);
  }

  protected isProfileInvalid(controlName: 'code' | 'name' | 'description'): boolean {
    return shouldDisplayControlError(
      this.profileForm.controls[controlName],
      this.profileSubmitted(),
    );
  }

  protected submitProfile(): void {
    this.profileSubmitted.set(true);
    this.profileError.set(null);

    if (this.profileForm.invalid) {
      markFormGroupTouched(this.profileForm);
      return;
    }

    const perms = Array.from(this.selectedProfilePerms());
    if (perms.length === 0) {
      this.profileError.set('Veuillez sélectionner au moins une permission pour ce profil.');
      return;
    }

    const raw = this.profileForm.getRawValue();
    const editing = this.editingProfile();
    this.profileSaving.set(true);

    if (editing) {
      this.rolesProfilesService
        .updateProfile(editing.id, {
          name: raw.name.trim(),
          description: raw.description.trim() || undefined,
          baseRole: raw.baseRole,
          isActive: raw.isActive,
          permissions: perms,
        })
        .subscribe({
          next: () => {
            this.profileSaving.set(false);
            this.closeProfileModal();
            this.notificationService.success('Le profil personnalisé a été mis à jour.');
            this.loadChoirConfiguration(this.selectedChoirId());
          },
          error: (err: unknown) => {
            this.profileSaving.set(false);
            this.profileError.set(extractUserErrorMessage(err));
          },
        });
      return;
    }

    this.rolesProfilesService
      .createProfile({
        choirId: raw.choirId || null,
        code: raw.code.trim().toUpperCase(),
        name: raw.name.trim(),
        description: raw.description.trim() || undefined,
        baseRole: raw.baseRole,
        permissions: perms,
      })
      .subscribe({
        next: () => {
          this.profileSaving.set(false);
          this.closeProfileModal();
          this.notificationService.success('Le profil personnalisé a été créé.');
          this.loadChoirConfiguration(this.selectedChoirId());
        },
        error: (err: unknown) => {
          this.profileSaving.set(false);
          this.profileError.set(extractUserErrorMessage(err));
        },
      });
  }

  protected async deleteProfile(profile: CustomProfileItem): Promise<void> {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Supprimer le profil',
      message: `Voulez-vous supprimer le profil « ${profile.name} » ?`,
      confirmLabel: 'Supprimer',
      cancelLabel: 'Annuler',
      tone: 'danger',
    });

    if (!confirmed) return;

    this.rolesProfilesService.deleteProfile(profile.id).subscribe({
      next: () => {
        this.notificationService.success('Profil supprimé avec succès.');
        this.loadChoirConfiguration(this.selectedChoirId());
      },
      error: () => {
        // Notifié par ErrorInterceptor
      },
    });
  }
}
