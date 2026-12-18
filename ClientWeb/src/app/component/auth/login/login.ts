import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { NotificationService } from '../../../services/notification.service';
import { extractUserErrorMessage } from '../../../interceptors/error.interceptor';
import { CustomValidators } from '../../../shared/validators/custom-validators';
import { markFormGroupTouched, shouldDisplayControlError } from '../../../shared/utils/form-error.util';
import { FormErrorComponent } from '../../../shared/components/form-error/form-error';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, FormErrorComponent],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly notificationService = inject(NotificationService);
  private readonly router = inject(Router);

  protected readonly submitted = signal(false);
  protected readonly submitting = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly serverErrorMessage = signal<string | null>(null);

  protected readonly loginForm = this.fb.nonNullable.group({
    email: ['', [CustomValidators.requiredField("L'adresse e-mail"), CustomValidators.emailFormat()]],
    password: ['', [CustomValidators.requiredField('Le mot de passe')]],
  });

  protected isInvalid(controlName: 'email' | 'password'): boolean {
    return shouldDisplayControlError(this.loginForm.controls[controlName], this.submitted());
  }

  protected togglePasswordVisibility(): void {
    this.showPassword.update((v) => !v);
  }

  protected onSubmit(): void {
    this.submitted.set(true);
    this.serverErrorMessage.set(null);

    if (this.loginForm.invalid) {
      markFormGroupTouched(this.loginForm);
      return;
    }

    const { email, password } = this.loginForm.getRawValue();
    this.submitting.set(true);

    this.authService
      .login({
        email: email.trim(),
        password,
        deviceType: 'WEB',
        deviceInfo: 'Console Web Administration Chorale EBA',
      })
      .subscribe({
        next: (user) => {
          this.submitting.set(false);
          this.notificationService.success(
            `Bienvenue, ${user.firstName} ${user.lastName}.`,
            'Connexion réussie',
          );
          void this.router.navigate(['/dashboard']);
        },
        error: (err: unknown) => {
          this.submitting.set(false);
          this.serverErrorMessage.set(extractUserErrorMessage(err));
        },
      });
  }
}
