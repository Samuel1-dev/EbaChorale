import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ChoirPermission } from '../../common/constants/permissions';
import { RequireChoirPermissions } from '../../common/decorators/choir-permissions.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { ChoirMembershipGuard } from '../../common/guards/choir-membership.guard';
import { SafeUuidPipe } from '../../common/pipes/safe-uuid.pipe';
import { StatisticsService } from './statistics.service';

@ApiTags('Statistics')
@ApiBearerAuth('JWT-auth')
@UseGuards(ChoirMembershipGuard)
@Controller('chorales/:choirId/statistics')
export class StatisticsController {
  constructor(private readonly statisticsService: StatisticsService) {}

  @Get('overview')
  @RequireChoirPermissions(ChoirPermission.STATS_ACTIVITY_READ)
  @ResponseMessage("Statistiques d'activité récupérées avec succès.")
  @ApiOperation({ summary: "Vue d'ensemble des activités de la chorale" })
  async getOverview(@Param('choirId', SafeUuidPipe) choirId: string) {
    return this.statisticsService.getActivityOverview(choirId);
  }

  @Get('attendance')
  @RequireChoirPermissions(ChoirPermission.STATS_ATTENDANCE_READ)
  @ResponseMessage('Statistiques de présence récupérées avec succès.')
  @ApiOperation({ summary: 'Statistiques de présence et codes d’absence' })
  async getAttendance(@Param('choirId', SafeUuidPipe) choirId: string) {
    return this.statisticsService.getAttendanceStats(choirId);
  }

  @Get('contributions')
  @RequireChoirPermissions(ChoirPermission.STATS_FINANCE_READ)
  @ResponseMessage('Statistiques financières des cotisations récupérées.')
  @ApiOperation({ summary: 'Statistiques des cotisations de la chorale' })
  async getContributions(@Param('choirId', SafeUuidPipe) choirId: string) {
    return this.statisticsService.getContributionStats(choirId);
  }
}
