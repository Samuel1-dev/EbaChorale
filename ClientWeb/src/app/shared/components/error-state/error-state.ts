import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-error-state',
  templateUrl: './error-state.html',
  styleUrl: './error-state.scss',
})
export class ErrorStateComponent {
  readonly title = input<string>('Impossible de charger les données');
  readonly message = input<string>('Une erreur est survenue lors du chargement. Veuillez réessayer.');
  readonly retryLabel = input<string>('Réessayer');
  readonly retry = output<void>();
}
