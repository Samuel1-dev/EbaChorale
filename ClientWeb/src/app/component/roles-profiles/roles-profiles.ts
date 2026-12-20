import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ChoirsService } from '../../services/choirs.service';
import { RolesProfilesService } from '../../services/roles-profiles.service';
import { NotificationService } from '../../services/notification.service';
import {
  AdminChoirSummary,
  StandardRoleEntry,
} from '../../_interfaces/choir-admin.interface';
import { ChoirRole } from '../../_interfaces/auth.interface';
import { PERMISSION_LABELS } from '../../config/error-messages.config';
import { extractUserErrorMessage } from '../../interceptors/error.interceptor';
import { ChoirRoleLabelPipe } from '../../shared/pipes/french-labels.pipe';
import { ErrorStateComponent } from '../../shared/components/error-state/error-state';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state';

@Component({
  selector: 'app-roles-profiles',
  imports: [
    CommonModule,
    ChoirRoleLabelPipe,
    ErrorStateComponent,
    EmptyStateComponent,
  ],
  templateUrl: './roles-profiles.html',
  styleUrl: './roles-profiles.scss',
})
export class RolesProfilesComponent implements OnInit {
  private readonly choirsService = inject(ChoirsService);
  private readonly rolesProfilesService = inject(RolesProfilesService);
  private readonly notificationService = inject(NotificationService);

  protected readonly choirs = signal<AdminChoirSummary[]>([]);
  protected readonly selectedChoirId = signal<string>('');
  protected readonly pendingChoirId = signal<string>('');
  protected readonly standardRoles = signal<StandardRoleEntry[]>([]);
  protected readonly availablePermissions = signal<string[]>(Object.keys(PERMISSION_LABELS));
  protected readonly loadError = signal<string | null>(null);

  protected readonly editingRole = signal<StandardRoleEntry | null>(null);
  protected readonly rolePermissionsDraft = signal<Set<string>>(new Set());
  protected readonly roleSaving = signal(false);
  protected readonly roleError = signal<string | null>(null);

  protected readonly permissionLabels = PERMISSION_LABELS;

  ngOnInit(): void {
    this.choirsService.listChoirs().subscribe({
      next: (items) => {
        this.choirs.set(items);
        if (items.length > 0 && !this.selectedChoirId()) {
          this.selectedChoirId.set(items[0].id);
          this.pendingChoirId.set(items[0].id);
        }
        this.loadData();
      },
      error: (err: unknown) => {
        this.loadError.set(extractUserErrorMessage(err));
      },
    });
  }

  protected loadData(): void {
    const choirId = this.selectedChoirId();
    if (!choirId) {
      return;
    }

    this.loadError.set(null);
    this.rolesProfilesService.getChoirRoles(choirId).subscribe({
      next: (res) => {
        this.standardRoles.set(res.standardRoles);
        if (res.availablePermissions.length > 0) {
          this.availablePermissions.set(res.availablePermissions);
        }
      },
      error: (err: unknown) => {
        this.loadError.set(extractUserErrorMessage(err));
      },
    });
  }

  protected onSelectChoir(choirId: string): void {
    this.pendingChoirId.set(choirId);
  }

  protected applyChoirFilter(): void {
    const choirId = this.pendingChoirId();
    if (!choirId) {
      return;
    }
    this.selectedChoirId.set(choirId);
    this.loadData();
  }

  protected getPermissionLabel(code: string): string {
    return this.permissionLabels[code] ?? code;
  }

  protected openEditRoleModal(roleEntry: StandardRoleEntry): void {
    this.editingRole.set(roleEntry);
    this.rolePermissionsDraft.set(new Set(roleEntry.permissions));
    this.roleError.set(null);
  }

  protected closeModals(): void {
    this.editingRole.set(null);
    this.roleError.set(null);
  }

  protected toggleRolePermission(perm: string): void {
    const next = new Set(this.rolePermissionsDraft());
    if (next.has(perm)) {
      next.delete(perm);
    } else {
      next.add(perm);
    }
    this.rolePermissionsDraft.set(next);
  }

  protected submitRolePermissions(): void {
    const target = this.editingRole();
    const choirId = this.selectedChoirId();
    if (!target || !choirId) return;

    this.roleSaving.set(true);
    this.roleError.set(null);

    const permissions = Array.from(this.rolePermissionsDraft());
    this.rolesProfilesService
      .updateChoirRolePermissions(choirId, target.role as ChoirRole, permissions)
      .subscribe({
        next: () => {
          this.roleSaving.set(false);
          this.closeModals();
          this.notificationService.success(
            'Les permissions du rôle ont été mises à jour.',
          );
          this.loadData();
        },
        error: (err: unknown) => {
          this.roleSaving.set(false);
          this.roleError.set(extractUserErrorMessage(err));
        },
      });
  }
}
