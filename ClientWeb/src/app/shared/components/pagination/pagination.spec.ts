import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PaginationComponent } from './pagination';

@Component({
  imports: [PaginationComponent],
  template: `
    <app-pagination
      [currentPage]="page()"
      [totalPages]="totalPages()"
      [totalItems]="totalItems()"
      (pageChange)="onPage($event)"
    />
  `,
})
class PaginationHostComponent {
  readonly page = signal(2);
  readonly totalPages = signal(4);
  readonly totalItems = signal(55);
  lastEmittedPage: number | null = null;

  onPage(p: number): void {
    this.lastEmittedPage = p;
  }
}

describe('PaginationComponent', () => {
  let fixture: ComponentFixture<PaginationHostComponent>;
  let host: PaginationHostComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaginationHostComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(PaginationHostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('affiche les boutons Précédent et Suivant et émet la page suivante/précédente', () => {
    const prevBtn = fixture.nativeElement.querySelector(
      '.page-nav-btn--prev',
    ) as HTMLButtonElement;
    const nextBtn = fixture.nativeElement.querySelector(
      '.page-nav-btn--next',
    ) as HTMLButtonElement;

    expect(prevBtn.textContent?.trim()).toContain('Précédent');
    expect(nextBtn.textContent?.trim()).toContain('Suivant');

    nextBtn.click();
    expect(host.lastEmittedPage).toBe(3);

    prevBtn.click();
    expect(host.lastEmittedPage).toBe(1);
  });

  it('désactive Précédent sur la page 1 et Suivant sur la dernière page', () => {
    host.page.set(1);
    fixture.detectChanges();
    const prevBtn = fixture.nativeElement.querySelector(
      '.page-nav-btn--prev',
    ) as HTMLButtonElement;
    const nextBtn = fixture.nativeElement.querySelector(
      '.page-nav-btn--next',
    ) as HTMLButtonElement;

    expect(prevBtn.disabled).toBe(true);
    expect(nextBtn.disabled).toBe(false);

    host.page.set(4);
    fixture.detectChanges();
    expect(prevBtn.disabled).toBe(false);
    expect(nextBtn.disabled).toBe(true);
  });
});
