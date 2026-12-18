import { Global, Module } from '@nestjs/common';
import { ChoirMembershipGuard } from './guards/choir-membership.guard';
import { CsrfGuard } from './guards/csrf.guard';
import { SuperAdminGuard } from './guards/super-admin.guard';
import { AuditLogService } from './services/audit-log.service';
import { AppLoggerService } from './utils/app-logger.service';

@Global()
@Module({
  providers: [
    AppLoggerService,
    AuditLogService,
    ChoirMembershipGuard,
    CsrfGuard,
    SuperAdminGuard,
  ],
  exports: [
    AppLoggerService,
    AuditLogService,
    ChoirMembershipGuard,
    CsrfGuard,
    SuperAdminGuard,
  ],
})
export class CommonModule {}
