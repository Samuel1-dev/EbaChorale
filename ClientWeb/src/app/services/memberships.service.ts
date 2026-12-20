import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { ApiSuccessResponse, PaginatedResult } from '../_interfaces/api-response.interface';
import { ChoirRole, MembershipStatus } from '../_interfaces/auth.interface';
import {
  AdminListMembershipRequestsParams,
  AdminMembershipItem,
  AdminUpdateMembershipRequest,
  AdminUpsertMembershipRequest,
  UpdateMemberPermissionsRequest,
} from '../_interfaces/choir-admin.interface';
import { environment } from '../../environments/environment';
import { API_PATHS } from '../config/api.config';

@Injectable({ providedIn: 'root' })
export class MembershipsService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  listMembershipRequests(
    query: AdminListMembershipRequestsParams = {},
  ): Observable<PaginatedResult<AdminMembershipItem>> {
    let params = new HttpParams();
    if (query.page) params = params.set('page', String(query.page));
    if (query.limit) params = params.set('limit', String(query.limit));
    if (query.search?.trim()) params = params.set('search', query.search.trim());
    if (query.choirId) params = params.set('choirId', query.choirId);
    if (query.status) params = params.set('status', query.status);

    return this.http
      .get<ApiSuccessResponse<PaginatedResult<AdminMembershipItem>>>(
        `${this.apiUrl}${API_PATHS.admin.membershipRequests}`,
        { params },
      )
      .pipe(map((res) => res.data));
  }

  listChoirMemberships(
    choirId: string,
    status?: MembershipStatus | '',
    page = 1,
    limit = 15,
  ): Observable<PaginatedResult<AdminMembershipItem>> {
    let params = new HttpParams()
      .set('page', String(page))
      .set('limit', String(limit));
    if (status) params = params.set('status', status);

    return this.http
      .get<ApiSuccessResponse<PaginatedResult<AdminMembershipItem>>>(
        `${this.apiUrl}${API_PATHS.admin.choraleMemberships(choirId)}`,
        { params },
      )
      .pipe(map((res) => res.data));
  }

  upsertChoirMembership(
    choirId: string,
    payload: AdminUpsertMembershipRequest,
  ): Observable<AdminMembershipItem> {
    return this.http
      .put<ApiSuccessResponse<AdminMembershipItem>>(
        `${this.apiUrl}${API_PATHS.admin.choraleMemberships(choirId)}`,
        payload,
      )
      .pipe(map((res) => res.data));
  }

  updateChoirMembership(
    choirId: string,
    membershipId: string,
    payload: AdminUpdateMembershipRequest,
  ): Observable<AdminMembershipItem> {
    return this.http
      .patch<ApiSuccessResponse<AdminMembershipItem>>(
        `${this.apiUrl}${API_PATHS.admin.choraleMembershipById(choirId, membershipId)}`,
        payload,
      )
      .pipe(map((res) => res.data));
  }

  updateMemberPermissions(
    choirId: string,
    membershipId: string,
    payload: UpdateMemberPermissionsRequest,
  ): Observable<unknown> {
    return this.http
      .put<ApiSuccessResponse<unknown>>(
        `${this.apiUrl}${API_PATHS.admin.choraleMembershipPermissions(choirId, membershipId)}`,
        payload,
      )
      .pipe(map((res) => res.data));
  }

  approveMembership(
    choirId: string,
    membershipId: string,
    role?: ChoirRole,
    profileId?: string,
  ): Observable<AdminMembershipItem> {
    return this.http
      .patch<ApiSuccessResponse<AdminMembershipItem>>(
        `${this.apiUrl}${API_PATHS.admin.approveMembership(choirId, membershipId)}`,
        {
          ...(role ? { role } : {}),
          ...(profileId ? { profileId } : {}),
        },
      )
      .pipe(map((res) => res.data));
  }

  rejectMembership(
    choirId: string,
    membershipId: string,
    reason?: string,
  ): Observable<AdminMembershipItem> {
    return this.http
      .patch<ApiSuccessResponse<AdminMembershipItem>>(
        `${this.apiUrl}${API_PATHS.admin.rejectMembership(choirId, membershipId)}`,
        { ...(reason?.trim() ? { reason: reason.trim() } : {}) },
      )
      .pipe(map((res) => res.data));
  }

  removeChoirMembership(
    choirId: string,
    membershipId: string,
  ): Observable<{ removed: boolean }> {
    return this.http
      .delete<ApiSuccessResponse<{ removed: boolean }>>(
        `${this.apiUrl}${API_PATHS.admin.choraleMembershipById(choirId, membershipId)}`,
      )
      .pipe(map((res) => res.data));
  }
}
