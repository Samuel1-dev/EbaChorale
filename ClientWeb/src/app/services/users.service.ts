import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { ApiSuccessResponse, PaginatedResult } from '../_interfaces/api-response.interface';
import { AdminUserProfile } from '../_interfaces/auth.interface';
import {
  AdminListUsersParams,
  AdminUpdateUserProfileRequest,
  AdminUpdateUserStatusRequest,
  AdminUserListItem,
  ChangeMyPasswordRequest,
  UpdateMyProfileRequest,
} from '../_interfaces/user.interface';
import { environment } from '../../environments/environment';
import { API_PATHS } from '../config/api.config';

@Injectable({ providedIn: 'root' })
export class UsersService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  listUsers(
    query: AdminListUsersParams = {},
  ): Observable<PaginatedResult<AdminUserListItem>> {
    let params = new HttpParams();
    if (query.page) params = params.set('page', String(query.page));
    if (query.limit) params = params.set('limit', String(query.limit));
    if (query.search?.trim()) params = params.set('search', query.search.trim());
    if (query.status) params = params.set('status', query.status);

    return this.http
      .get<ApiSuccessResponse<PaginatedResult<AdminUserListItem>>>(
        `${this.apiUrl}${API_PATHS.admin.users}`,
        { params },
      )
      .pipe(map((res) => res.data));
  }

  updateUserProfile(
    userId: string,
    payload: AdminUpdateUserProfileRequest,
  ): Observable<AdminUserProfile> {
    return this.http
      .patch<ApiSuccessResponse<AdminUserProfile>>(
        `${this.apiUrl}${API_PATHS.admin.userById(userId)}`,
        payload,
      )
      .pipe(map((res) => res.data));
  }

  updateUserStatus(
    userId: string,
    payload: AdminUpdateUserStatusRequest,
  ): Observable<{ id: string; email: string; status: string }> {
    return this.http
      .patch<ApiSuccessResponse<{ id: string; email: string; status: string }>>(
        `${this.apiUrl}${API_PATHS.admin.userStatus(userId)}`,
        payload,
      )
      .pipe(map((res) => res.data));
  }

  deleteUser(userId: string): Observable<{ deleted: boolean }> {
    return this.http
      .delete<ApiSuccessResponse<{ deleted: boolean }>>(
        `${this.apiUrl}${API_PATHS.admin.userById(userId)}`,
      )
      .pipe(map((res) => res.data));
  }

  updateMyProfile(payload: UpdateMyProfileRequest): Observable<AdminUserProfile> {
    return this.http
      .patch<ApiSuccessResponse<AdminUserProfile>>(
        `${this.apiUrl}${API_PATHS.users.me}`,
        payload,
      )
      .pipe(map((res) => res.data));
  }

  changeMyPassword(
    payload: ChangeMyPasswordRequest,
  ): Observable<{ changed: boolean }> {
    return this.http
      .patch<ApiSuccessResponse<{ changed: boolean }>>(
        `${this.apiUrl}${API_PATHS.users.myPassword}`,
        payload,
      )
      .pipe(map((res) => res.data));
  }
}
