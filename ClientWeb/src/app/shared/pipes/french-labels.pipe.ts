import { Pipe, PipeTransform } from '@angular/core';
import {
  ChoirRole,
  MembershipStatus,
  UserStatus,
} from '../../_interfaces/auth.interface';
import {
  CHOIR_ROLE_LABELS,
  MEMBERSHIP_STATUS_LABELS,
  PERMISSION_LABELS,
  USER_STATUS_LABELS,
} from '../../config/error-messages.config';

@Pipe({ name: 'choirRoleLabel' })
export class ChoirRoleLabelPipe implements PipeTransform {
  transform(value: ChoirRole | string | null | undefined): string {
    if (!value) return '—';
    return CHOIR_ROLE_LABELS[value as ChoirRole] ?? value;
  }
}

@Pipe({ name: 'membershipStatusLabel' })
export class MembershipStatusLabelPipe implements PipeTransform {
  transform(value: MembershipStatus | string | null | undefined): string {
    if (!value) return '—';
    return MEMBERSHIP_STATUS_LABELS[value as MembershipStatus] ?? value;
  }
}

@Pipe({ name: 'userStatusLabel' })
export class UserStatusLabelPipe implements PipeTransform {
  transform(value: UserStatus | string | null | undefined): string {
    if (!value) return '—';
    return USER_STATUS_LABELS[value as UserStatus] ?? value;
  }
}

@Pipe({ name: 'permissionLabel' })
export class PermissionLabelPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    if (!value) return '—';
    return PERMISSION_LABELS[value] ?? value;
  }
}
