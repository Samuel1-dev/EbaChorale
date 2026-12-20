import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { ApiSuccessResponse } from '../_interfaces/api-response.interface';
import { ChoirRole } from '../_interfaces/auth.interface';
import {
  ChoirRolesResponse,
  StandardRoleEntry,
} from '../_interfaces/choir-admin.interface';
import { environment } from '../../environments/environment';
import { API_PATHS } from '../config/api.config';

@Injectable({ providedIn: 'root' })
export class RolesProfilesService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  getChoirRoles(choirId: string): Observable<ChoirRolesResponse> {
    return this.http
      .get<ApiSuccessResponse<ChoirRolesResponse>>(
        `${this.apiUrl}${API_PATHS.admin.choraleRoles(choirId)}`,
      )
      .pipe(map((res) => res.data));
  }

  updateChoirRolePermissions(
    choirId: string,
    role: ChoirRole,
    permissions: string[],
  ): Observable<StandardRoleEntry> {
    return this.http
      .put<ApiSuccessResponse<StandardRoleEntry>>(
        `${this.apiUrl}${API_PATHS.admin.choraleRolePermissions(choirId, role)}`,
        { permissions },
      )
      .pipe(map((res) => res.data));
  }
}
