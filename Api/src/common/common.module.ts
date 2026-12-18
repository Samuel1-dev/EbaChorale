import { Global, Module } from '@nestjs/common';
import { ChoirMembershipGuard } from './guards/choir-membership.guard';
import { SuperAdminGuard } from './guards/super-admin.guard';
import { AuditLogService } from './services/audit-log.service';
import { AppLoggerService } from './utils/app-logger.service';

@Global()
@Module({
  providers: [
    AppLoggerService,
    AuditLogService,
    ChoirMembershipGuard,
    SuperAdminGuard,
  ],
  exports: [
    AppLoggerService,
    AuditLogService,
    ChoirMembershipGuard,
    SuperAdminGuard,
  ],
})
export class CommonModule {}
