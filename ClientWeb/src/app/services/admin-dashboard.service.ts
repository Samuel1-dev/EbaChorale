import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { ApiSuccessResponse, PaginatedResult } from '../_interfaces/api-response.interface';
import { AdminDashboardData } from '../_interfaces/choir-admin.interface';
import { NotificationItem } from '../_interfaces/audit-notification.interface';
import { environment } from '../../environments/environment';
import { API_PATHS } from '../config/api.config';

export interface NotificationsListResult extends PaginatedResult<NotificationItem> {
  unreadCount: number;
}

@Injectable({ providedIn: 'root' })
export class AdminDashboardService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  getDashboard(): Observable<AdminDashboardData> {
    return this.http
      .get<ApiSuccessResponse<AdminDashboardData>>(`${this.apiUrl}${API_PATHS.admin.dashboard}`)
      .pipe(map((res) => res.data));
  }

  getMyNotifications(page = 1, limit = 10): Observable<NotificationsListResult> {
    const params = new HttpParams()
      .set('page', String(page))
      .set('limit', String(limit));
    return this.http
      .get<ApiSuccessResponse<NotificationsListResult>>(
        `${this.apiUrl}${API_PATHS.notifications.list}`,
        { params },
      )
      .pipe(map((res) => res.data));
  }

  markNotificationAsRead(notificationId: string): Observable<void> {
    return this.http
      .patch<ApiSuccessResponse<unknown>>(
        `${this.apiUrl}${API_PATHS.notifications.markRead(notificationId)}`,
        {},
      )
      .pipe(map(() => undefined));
  }

  markAllNotificationsAsRead(): Observable<void> {
    return this.http
      .patch<ApiSuccessResponse<unknown>>(
        `${this.apiUrl}${API_PATHS.notifications.readAll}`,
        {},
      )
      .pipe(map(() => undefined));
  }
}
