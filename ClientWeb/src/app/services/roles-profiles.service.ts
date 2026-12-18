import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { ApiSuccessResponse } from '../_interfaces/api-response.interface';
import { ChoirRole } from '../_interfaces/auth.interface';
import {
  ChoirRolesResponse,
  CreateChoirProfileRequest,
  CustomProfileItem,
  StandardRoleEntry,
  UpdateChoirProfileRequest,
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

  listProfiles(choirId?: string): Observable<CustomProfileItem[]> {
    let params = new HttpParams();
    if (choirId) params = params.set('choirId', choirId);
    return this.http
      .get<ApiSuccessResponse<CustomProfileItem[]>>(
        `${this.apiUrl}${API_PATHS.admin.profiles}`,
        { params },
      )
      .pipe(map((res) => res.data));
  }

  createProfile(payload: CreateChoirProfileRequest): Observable<CustomProfileItem> {
    return this.http
      .post<ApiSuccessResponse<CustomProfileItem>>(
        `${this.apiUrl}${API_PATHS.admin.profiles}`,
        payload,
      )
      .pipe(map((res) => res.data));
  }

  updateProfile(
    profileId: string,
    payload: UpdateChoirProfileRequest,
  ): Observable<CustomProfileItem> {
    return this.http
      .patch<ApiSuccessResponse<CustomProfileItem>>(
        `${this.apiUrl}${API_PATHS.admin.profileById(profileId)}`,
        payload,
      )
      .pipe(map((res) => res.data));
  }

  deleteProfile(profileId: string): Observable<{ deleted: boolean }> {
    return this.http
      .delete<ApiSuccessResponse<{ deleted: boolean }>>(
        `${this.apiUrl}${API_PATHS.admin.profileById(profileId)}`,
      )
      .pipe(map((res) => res.data));
  }
}
