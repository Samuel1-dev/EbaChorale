import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-empty-state',
  templateUrl: './empty-state.html',
  styleUrl: './empty-state.scss',
})
export class EmptyStateComponent {
  readonly title = input<string>('Aucun élément trouvé');
  readonly description = input<string>('Aucune donnée ne correspond à votre sélection actuelle.');
  readonly actionLabel = input<string | null>(null);
  readonly action = output<void>();
}
