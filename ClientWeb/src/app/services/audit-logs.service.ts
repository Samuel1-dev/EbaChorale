import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { ApiSuccessResponse, PaginatedResult } from '../_interfaces/api-response.interface';
import { AuditLogItem, AuditLogsQueryParams } from '../_interfaces/audit-notification.interface';
import { environment } from '../../environments/environment';
import { API_PATHS } from '../config/api.config';

@Injectable({ providedIn: 'root' })
export class AuditLogsService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  listAuditLogs(
    query: AuditLogsQueryParams = {},
  ): Observable<PaginatedResult<AuditLogItem>> {
    let params = new HttpParams();
    if (query.page) params = params.set('page', String(query.page));
    if (query.limit) params = params.set('limit', String(query.limit));
    if (query.choirId) params = params.set('choirId', query.choirId);
    if (query.action?.trim()) params = params.set('action', query.action.trim());

    return this.http
      .get<ApiSuccessResponse<PaginatedResult<AuditLogItem>>>(
        `${this.apiUrl}${API_PATHS.admin.auditLogs}`,
        { params },
      )
      .pipe(map((res) => res.data));
  }
}
