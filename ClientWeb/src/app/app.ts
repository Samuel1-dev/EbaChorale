import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastContainerComponent } from './shared/components/toast-container/toast-container';
import { ConfirmDialogComponent } from './shared/components/confirm-dialog/confirm-dialog';
import { LoadingOverlayComponent } from './shared/components/loading-overlay/loading-overlay';

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    ToastContainerComponent,
    ConfirmDialogComponent,
    LoadingOverlayComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly title = signal('Chorale EBA — Administration');
}
