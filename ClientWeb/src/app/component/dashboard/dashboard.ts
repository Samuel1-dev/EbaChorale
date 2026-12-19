import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AdminDashboardService } from '../../services/admin-dashboard.service';
import { MembershipsService } from '../../services/memberships.service';
import { AdminDashboardData, AdminMembershipItem } from '../../_interfaces/choir-admin.interface';
import { ChoirRoleLabelPipe, MembershipStatusLabelPipe } from '../../shared/pipes/french-labels.pipe';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge';
import { PaginationComponent } from '../../shared/components/pagination/pagination';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state';
import { extractUserErrorMessage } from '../../interceptors/error.interceptor';

@Component({
  selector: 'app-dashboard',
  imports: [
    CommonModule,
    RouterLink,
    ChoirRoleLabelPipe,
    MembershipStatusLabelPipe,
    StatusBadgeComponent,
    PaginationComponent,
    EmptyStateComponent,
    ErrorStateComponent,
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class DashboardComponent implements OnInit {
  private readonly dashboardService = inject(AdminDashboardService);
  private readonly membershipsService = inject(MembershipsService);

  protected readonly dashboard = signal<AdminDashboardData | null>(null);
  protected readonly dashboardError = signal<string | null>(null);
  protected readonly pendingRequests = signal<AdminMembershipItem[]>([]);
  protected readonly requestsError = signal<string | null>(null);
  protected readonly requestsPage = signal(1);
  protected readonly requestsTotalPages = signal(1);
  protected readonly requestsTotalItems = signal(0);

  protected readonly activeChoirsCount = computed(
    () => this.dashboard()?.choirs.filter((c) => c.isActive).length ?? 0,
  );
  protected readonly totalChoirMemberships = computed(() =>
    (this.dashboard()?.choirs ?? []).reduce((sum, c) => sum + c._count.memberships, 0),
  );

  ngOnInit(): void {
    this.loadDashboard();
    this.loadPendingRequests(1);
  }

  protected loadDashboard(): void {
    this.dashboardError.set(null);
    this.dashboardService.getDashboard().subscribe({
      next: (data) => this.dashboard.set(data),
      error: (err: unknown) => this.dashboardError.set(extractUserErrorMessage(err)),
    });
  }

  protected loadPendingRequests(page = 1): void {
    this.requestsError.set(null);
    this.membershipsService
      .listMembershipRequests({
        page,
        limit: 15,
        status: 'PENDING',
      })
      .subscribe({
        next: (res) => {
          this.pendingRequests.set(res.items);
          this.requestsPage.set(res.meta.page);
          this.requestsTotalPages.set(res.meta.totalPages);
          this.requestsTotalItems.set(res.meta.total);
        },
        error: (err: unknown) => this.requestsError.set(extractUserErrorMessage(err)),
      });
  }

  protected getInitials(name: string): string {
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase() || 'MB';
    }
    return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
  }
}
