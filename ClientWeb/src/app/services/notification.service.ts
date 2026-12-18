import { Injectable, signal } from '@angular/core';
import { ToastMessage, ToastType } from '../_interfaces/audit-notification.interface';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly toastsSignal = signal<ToastMessage[]>([]);
  readonly toasts = this.toastsSignal.asReadonly();

  private lastSessionExpiredAt = 0;

  show(
    type: ToastType,
    title: string,
    message: string,
    durationMs = 5000,
  ): void {
    const existing = this.toastsSignal().find(
      (item) => item.type === type && item.message === message,
    );
    if (existing) {
      return;
    }

    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    this.toastsSignal.update((list) => [...list, { id, type, title, message }]);

    if (durationMs > 0) {
      setTimeout(() => this.dismiss(id), durationMs);
    }
  }

  success(message: string, title = 'Opération réussie'): void {
    this.show('success', title, message, 4500);
  }

  error(message: string, title = 'Erreur'): void {
    this.show('error', title, message, 6500);
  }

  warning(message: string, title = 'Attention'): void {
    this.show('warning', title, message, 5500);
  }

  info(message: string, title = 'Information'): void {
    this.show('info', title, message, 4500);
  }

  showSessionExpiredOnce(
    message = 'Votre session a expiré. Veuillez vous reconnecter.',
  ): void {
    const now = Date.now();
    if (now - this.lastSessionExpiredAt < 4000) {
      return;
    }
    this.lastSessionExpiredAt = now;
    this.show('error', 'Session expirée', message, 7000);
  }

  dismiss(id: string): void {
    this.toastsSignal.update((list) => list.filter((item) => item.id !== id));
  }

  clearAll(): void {
    this.toastsSignal.set([]);
  }
}
