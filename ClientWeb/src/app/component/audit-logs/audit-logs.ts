import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Subject, catchError, debounceTime, distinctUntilChanged, map, merge, of, switchMap } from 'rxjs';
import { AuditLogsService } from '../../services/audit-logs.service';
import { ChoirsService } from '../../services/choirs.service';
import { AuditLogItem } from '../../_interfaces/audit-notification.interface';
import { AdminChoirSummary } from '../../_interfaces/choir-admin.interface';
import { extractUserErrorMessage } from '../../interceptors/error.interceptor';
import { PaginationComponent } from '../../shared/components/pagination/pagination';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state';

@Component({
  selector: 'app-audit-logs',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    PaginationComponent,
    EmptyStateComponent,
    ErrorStateComponent,
  ],
  templateUrl: './audit-logs.html',
  styleUrl: './audit-logs.scss',
})
export class AuditLogsComponent implements OnInit {
  private readonly auditLogsService = inject(AuditLogsService);
  private readonly choirsService = inject(ChoirsService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reloadPage$ = new Subject<number>();

  protected readonly choirs = signal<AdminChoirSummary[]>([]);
  protected readonly logs = signal<AuditLogItem[]>([]);
  protected readonly loadError = signal<string | null>(null);
  protected readonly page = signal(1);
  protected readonly totalPages = signal(1);
  protected readonly totalItems = signal(0);
  protected readonly inspectedLog = signal<AuditLogItem | null>(null);

  protected readonly filterForm = this.fb.nonNullable.group({
    choirId: [''],
    action: [''],
  });

  ngOnInit(): void {
    this.choirsService.listChoirs().subscribe({
      next: (items) => this.choirs.set(items),
      error: () => {
        // Non bloquant
      },
    });

    const actionChanges$ = this.filterForm.controls.action.valueChanges.pipe(
      map((val) => val.trim()),
      debounceTime(250),
      distinctUntilChanged(),
      map(() => 1),
    );

    const choirChanges$ = this.filterForm.controls.choirId.valueChanges.pipe(
      distinctUntilChanged(),
      map(() => 1),
    );

    merge(this.reloadPage$, actionChanges$, choirChanges$)
      .pipe(
        switchMap((targetPage) => {
          this.loadError.set(null);
          const { choirId, action } = this.filterForm.getRawValue();
          return this.auditLogsService
            .listAuditLogs({
              page: targetPage,
              limit: 15,
              choirId: choirId || undefined,
              action: action.trim() || undefined,
            })
            .pipe(
              catchError((err: unknown) => {
                this.loadError.set(extractUserErrorMessage(err));
                return of(null);
              }),
            );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((res) => {
        if (!res) return;
        this.logs.set(res.items);
        this.page.set(res.meta.page);
        this.totalPages.set(res.meta.totalPages);
        this.totalItems.set(res.meta.total);
      });

    this.loadLogs(1);
  }

  protected loadLogs(targetPage = 1): void {
    this.reloadPage$.next(targetPage);
  }

  protected applyFilters(event: Event): void {
    event.preventDefault();
    this.loadLogs(1);
  }

  protected resetFilters(): void {
    this.filterForm.reset({ choirId: '', action: '' }, { emitEvent: false });
    this.loadLogs(1);
  }

  protected inspectLog(item: AuditLogItem): void {
    this.inspectedLog.set(item);
  }

  protected closeInspection(): void {
    this.inspectedLog.set(null);
  }

  protected formatMetadata(metadata: Record<string, unknown>): string {
    return JSON.stringify(metadata, null, 2);
  }
}
