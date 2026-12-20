import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { UsersService } from '../../services/users.service';
import { NotificationService } from '../../services/notification.service';
import { ConfirmDialogService } from '../../services/confirm-dialog.service';
import { ActiveSession, Gender } from '../../_interfaces/auth.interface';
import { extractUserErrorMessage } from '../../interceptors/error.interceptor';
import { CustomValidators } from '../../shared/validators/custom-validators';
import { markFormGroupTouched, shouldDisplayControlError } from '../../shared/utils/form-error.util';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state';
import { FormErrorComponent } from '../../shared/components/form-error/form-error';

@Component({
  selector: 'app-settings',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    StatusBadgeComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    FormErrorComponent,
  ],
  templateUrl: './settings.html',
  styleUrl: './settings.scss',
})
export class SettingsComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly usersService = inject(UsersService);
  private readonly notificationService = inject(NotificationService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly fb = inject(FormBuilder);

  protected readonly profileSubmitted = signal(false);
  protected readonly profileSaving = signal(false);
  protected readonly profileError = signal<string | null>(null);

  protected readonly passwordSubmitted = signal(false);
  protected readonly passwordSaving = signal(false);
  protected readonly passwordError = signal<string | null>(null);

  protected readonly sessions = signal<ActiveSession[]>([]);
  protected readonly sessionsError = signal<string | null>(null);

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

  protected readonly passwordForm = this.fb.nonNullable.group({
    currentPassword: ['', [CustomValidators.requiredField('Le mot de passe actuel')]],
    newPassword: [
      '',
      [
        CustomValidators.requiredField('Le nouveau mot de passe'),
        CustomValidators.strongPassword(),
      ],
    ],
    confirmPassword: [
      '',
      [
        CustomValidators.requiredField('La confirmation du mot de passe'),
        CustomValidators.matchControl(
          'newPassword',
          'La confirmation doit correspondre au nouveau mot de passe.',
        ),
      ],
    ],
  });

  ngOnInit(): void {
    const me = this.authService.currentUser();
    if (me) {
      this.profileForm.patchValue({
        firstName: me.firstName,
        lastName: me.lastName,
        phone: me.phone,
        gender: me.gender === 'FEMALE' ? 'FEMALE' : 'MALE',
      });
    }
    this.passwordForm.controls.newPassword.valueChanges.subscribe(() => {
      this.passwordForm.controls.confirmPassword.updateValueAndValidity();
    });
    this.loadSessions();
  }

  protected isProfileInvalid(name: 'firstName' | 'lastName' | 'phone' | 'gender'): boolean {
    return shouldDisplayControlError(
      this.profileForm.controls[name],
      this.profileSubmitted(),
    );
  }

  protected isPasswordInvalid(
    name: 'currentPassword' | 'newPassword' | 'confirmPassword',
  ): boolean {
    return shouldDisplayControlError(
      this.passwordForm.controls[name],
      this.passwordSubmitted(),
    );
  }

  protected saveProfile(): void {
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
          this.notificationService.success('Vos informations personnelles ont été mises à jour.');
        },
        error: (err: unknown) => {
          this.profileSaving.set(false);
          this.profileError.set(extractUserErrorMessage(err));
        },
      });
  }

  protected changePassword(): void {
    this.passwordSubmitted.set(true);
    this.passwordError.set(null);
    if (this.passwordForm.invalid) {
      markFormGroupTouched(this.passwordForm);
      return;
    }

    const raw = this.passwordForm.getRawValue();
    this.passwordSaving.set(true);

    this.usersService
      .changeMyPassword({
        currentPassword: raw.currentPassword,
        newPassword: raw.newPassword,
      })
      .subscribe({
        next: () => {
          this.passwordSaving.set(false);
          this.passwordSubmitted.set(false);
          this.passwordForm.reset({
            currentPassword: '',
            newPassword: '',
            confirmPassword: '',
          });
          this.notificationService.success('Votre mot de passe a été modifié avec succès.');
        },
        error: (err: unknown) => {
          this.passwordSaving.set(false);
          this.passwordError.set(extractUserErrorMessage(err));
        },
      });
  }

  protected loadSessions(): void {
    this.sessionsError.set(null);
    this.authService.getActiveSessions().subscribe({
      next: (items) => this.sessions.set(items),
      error: (err: unknown) => this.sessionsError.set(extractUserErrorMessage(err)),
    });
  }

  protected async revokeSession(session: ActiveSession): Promise<void> {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Révoquer la session',
      message: session.isCurrent
        ? 'Cette action va fermer votre session actuelle et vous déconnecter.'
        : 'Confirmez-vous la révocation de cet appareil ?',
      confirmLabel: 'Révoquer',
      cancelLabel: 'Annuler',
      tone: 'danger',
    });

    if (!confirmed) return;

    this.authService.revokeSession(session.id).subscribe({
      next: () => {
        this.notificationService.success('La session sélectionnée a été révoquée.');
        this.passwordForm.controls.newPassword.valueChanges.subscribe(() => {
      this.passwordForm.controls.confirmPassword.updateValueAndValidity();
    });
    this.loadSessions();
      },
      error: () => {
        // Notifié par ErrorInterceptor
      },
    });
  }

  protected async logoutAllDevices(): Promise<void> {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Déconnecter tous les appareils',
      message: 'Toutes vos sessions actives seront fermées immédiatement, y compris celle-ci.',
      confirmLabel: 'Tout déconnecter',
      cancelLabel: 'Annuler',
      tone: 'danger',
    });

    if (!confirmed) return;

    this.authService.logoutAll().subscribe({
      error: () => {
        // Session locale déjà nettoyée
      },
    });
  }
}
