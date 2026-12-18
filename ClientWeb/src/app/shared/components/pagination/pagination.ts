import { Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'app-pagination',
  templateUrl: './pagination.html',
  styleUrl: './pagination.scss',
})
export class PaginationComponent {
  readonly currentPage = input.required<number>();
  readonly totalPages = input.required<number>();
  readonly totalItems = input<number>(0);
  readonly pageChange = output<number>();

  protected readonly visiblePages = computed<number[]>(() => {
    const total = Math.max(1, this.totalPages());
    const current = Math.min(Math.max(1, this.currentPage()), total);
    const maxButtons = 5;

    let start = Math.max(1, current - Math.floor(maxButtons / 2));
    const end = Math.min(total, start + maxButtons - 1);

    if (end - start + 1 < maxButtons) {
      start = Math.max(1, end - maxButtons + 1);
    }

    const pages: number[] = [];
    for (let page = start; page <= end; page += 1) {
      pages.push(page);
    }
    return pages;
  });

  protected goToPage(page: number): void {
    const total = Math.max(1, this.totalPages());
    if (page < 1 || page > total || page === this.currentPage()) {
      return;
    }
    this.pageChange.emit(page);
  }
}
