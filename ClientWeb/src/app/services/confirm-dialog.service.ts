import { Injectable, signal } from '@angular/core';
import { ConfirmDialogOptions } from '../_interfaces/audit-notification.interface';

interface PendingConfirmation {
  options: ConfirmDialogOptions;
  resolve: (confirmed: boolean) => void;
}

@Injectable({ providedIn: 'root' })
export class ConfirmDialogService {
  private readonly activeDialogSignal = signal<PendingConfirmation | null>(
    null,
  );
  readonly activeDialog = this.activeDialogSignal.asReadonly();

  confirm(options: ConfirmDialogOptions): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      const previous = this.activeDialogSignal();
      if (previous) {
        previous.resolve(false);
      }

      this.activeDialogSignal.set({
        options: {
          confirmLabel: 'Confirmer',
          cancelLabel: 'Annuler',
          tone: 'primary',
          ...options,
        },
        resolve,
      });
    });
  }

  respond(confirmed: boolean): void {
    const current = this.activeDialogSignal();
    if (!current) {
      return;
    }
    this.activeDialogSignal.set(null);
    current.resolve(confirmed);
  }
}
