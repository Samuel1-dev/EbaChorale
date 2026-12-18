import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { ApiSuccessResponse } from '../_interfaces/api-response.interface';
import {
  AdminAssignPresidentRequest,
  AdminChoirSummary,
  AdminMembershipItem,
  AdminUpdateChoirRequest,
} from '../_interfaces/choir-admin.interface';
import { environment } from '../../environments/environment';
import { API_PATHS } from '../config/api.config';

@Injectable({ providedIn: 'root' })
export class ChoirsService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  listChoirs(): Observable<AdminChoirSummary[]> {
    return this.http
      .get<ApiSuccessResponse<AdminChoirSummary[]>>(`${this.apiUrl}${API_PATHS.admin.chorales}`)
      .pipe(map((res) => res.data));
  }

  updateChoir(
    choirId: string,
    payload: AdminUpdateChoirRequest,
  ): Observable<AdminChoirSummary> {
    return this.http
      .patch<ApiSuccessResponse<AdminChoirSummary>>(
        `${this.apiUrl}${API_PATHS.admin.choraleById(choirId)}`,
        payload,
      )
      .pipe(map((res) => res.data));
  }

  assignPresident(
    choirId: string,
    payload: AdminAssignPresidentRequest,
  ): Observable<AdminMembershipItem> {
    return this.http
      .post<ApiSuccessResponse<AdminMembershipItem>>(
        `${this.apiUrl}${API_PATHS.admin.assignPresident(choirId)}`,
        payload,
      )
      .pipe(map((res) => res.data));
  }
}
