import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ChoirPermission } from '../../common/constants/permissions';
import { RequireChoirPermissions } from '../../common/decorators/choir-permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { ChoirMembershipGuard } from '../../common/guards/choir-membership.guard';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { SafeUuidPipe } from '../../common/pipes/safe-uuid.pipe';
import {
  CreateManualRehearsalDto,
  CreateRehearsalScheduleDto,
  GenerateRehearsalsDto,
  UpdateRehearsalDto,
} from './dto/rehearsals.dto';
import { RehearsalsService } from './rehearsals.service';

@ApiTags('Rehearsals')
@ApiBearerAuth('JWT-auth')
@UseGuards(ChoirMembershipGuard)
@Controller('chorales/:choirId/rehearsals')
export class RehearsalsController {
  constructor(private readonly rehearsalsService: RehearsalsService) {}

  @Get('schedules')
  @RequireChoirPermissions(ChoirPermission.REHEARSAL_READ)
  @ResponseMessage('Calendriers récurrents récupérés avec succès.')
  @ApiOperation({ summary: 'Lister les calendriers récurrents de répétition' })
  async listSchedules(@Param('choirId', SafeUuidPipe) choirId: string) {
    return this.rehearsalsService.listSchedules(choirId);
  }

  @Post('schedules')
  @RequireChoirPermissions(ChoirPermission.REHEARSAL_WRITE)
  @ResponseMessage('Calendrier récurrent créé avec succès.')
  @ApiOperation({ summary: 'Créer un calendrier récurrent de répétition' })
  async createSchedule(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateRehearsalScheduleDto,
  ) {
    return this.rehearsalsService.createSchedule(choirId, user.userId, dto);
  }

  @Post('schedules/:scheduleId/generate')
  @RequireChoirPermissions(ChoirPermission.REHEARSAL_WRITE)
  @ResponseMessage('Séances de répétition générées avec succès.')
  @ApiOperation({
    summary: 'Générer des séances à partir d’un calendrier récurrent',
  })
  async generate(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('scheduleId', SafeUuidPipe) scheduleId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: GenerateRehearsalsDto,
  ) {
    return this.rehearsalsService.generateFromSchedule(
      choirId,
      scheduleId,
      user.userId,
      dto,
    );
  }

  @Delete('schedules/:scheduleId')
  @RequireChoirPermissions(ChoirPermission.REHEARSAL_WRITE)
  @ResponseMessage('Calendrier récurrent désactivé.')
  @ApiOperation({ summary: 'Désactiver un calendrier récurrent' })
  async deactivateSchedule(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('scheduleId', SafeUuidPipe) scheduleId: string,
  ) {
    return this.rehearsalsService.deactivateSchedule(choirId, scheduleId);
  }

  @Get()
  @RequireChoirPermissions(ChoirPermission.REHEARSAL_READ)
  @ResponseMessage('Répétitions récupérées avec succès.')
  @ApiOperation({ summary: 'Lister les répétitions de la chorale' })
  async listRehearsals(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.rehearsalsService.listRehearsals(choirId, query);
  }

  @Post()
  @RequireChoirPermissions(ChoirPermission.REHEARSAL_WRITE)
  @ResponseMessage('Répétition manuelle créée avec succès.')
  @ApiOperation({ summary: 'Créer une répétition manuelle' })
  async createManual(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateManualRehearsalDto,
  ) {
    return this.rehearsalsService.createManual(choirId, user.userId, dto);
  }

  @Patch(':rehearsalId')
  @RequireChoirPermissions(ChoirPermission.REHEARSAL_WRITE)
  @ResponseMessage('Répétition mise à jour avec succès.')
  @ApiOperation({ summary: 'Modifier ou annuler une répétition' })
  async updateRehearsal(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('rehearsalId', SafeUuidPipe) rehearsalId: string,
    @Body() dto: UpdateRehearsalDto,
  ) {
    return this.rehearsalsService.updateRehearsal(choirId, rehearsalId, dto);
  }
}
