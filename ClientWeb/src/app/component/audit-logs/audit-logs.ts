import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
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
    this.loadLogs(1);
  }

  protected loadLogs(targetPage = 1): void {
    this.loadError.set(null);
    const { choirId, action } = this.filterForm.getRawValue();
    this.auditLogsService
      .listAuditLogs({
        page: targetPage,
        limit: 15,
        choirId: choirId || undefined,
        action: action.trim() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.logs.set(res.items);
          this.page.set(res.meta.page);
          this.totalPages.set(res.meta.totalPages);
          this.totalItems.set(res.meta.total);
        },
        error: (err: unknown) => this.loadError.set(extractUserErrorMessage(err)),
      });
  }

  protected applyFilters(event: Event): void {
    event.preventDefault();
    this.loadLogs(1);
  }

  protected resetFilters(): void {
    this.filterForm.reset({ choirId: '', action: '' });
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
