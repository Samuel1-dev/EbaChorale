import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ChoirRole } from '@prisma/client';
import { ErrorCode, PublicErrorMessages } from '../../common/constants/error-codes';
import { ChoirPermission } from '../../common/constants/permissions';
import {
  RequireChoirPermissions,
  RequireChoirRoles,
} from '../../common/decorators/choir-permissions.decorator';
import {
  CurrentChoirContext,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { AppException } from '../../common/exceptions/app.exception';
import { ChoirMembershipGuard } from '../../common/guards/choir-membership.guard';
import {
  AuthenticatedUser,
  ChoirContext,
} from '../../common/interfaces/authenticated-user.interface';
import { RequestWithId } from '../../common/middleware/request-id.middleware';
import { SafeUuidPipe } from '../../common/pipes/safe-uuid.pipe';
import { AttendanceService } from './attendance.service';
import {
  DecideAbsenceDto,
  DeclareAbsenceDto,
  ListDeclarationsQueryDto,
  MarkAttendanceBatchDto,
} from './dto/attendance.dto';

@ApiTags('Attendance')
@ApiBearerAuth('JWT-auth')
@UseGuards(ChoirMembershipGuard)
@Controller('chorales/:choirId/attendance')
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Get('me')
  @RequireChoirPermissions(ChoirPermission.ATTENDANCE_READ)
  @ResponseMessage('Mes présences et absences récupérées avec succès.')
  @ApiOperation({ summary: 'Consulter mon historique de présences' })
  async getMyAttendance(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @CurrentChoirContext() choirContext: ChoirContext,
    @Query() query: PaginationQueryDto,
  ) {
    if (!choirContext.membership) {
      throw new AppException(
        PublicErrorMessages.FORBIDDEN,
        HttpStatus.FORBIDDEN,
        ErrorCode.CHOIR_MEMBERSHIP_REQUIRED,
      );
    }
    return this.attendanceService.getMyAttendance(
      choirId,
      choirContext.membership.id,
      query,
    );
  }

  @Get('rehearsals/:rehearsalId')
  @RequireChoirPermissions(ChoirPermission.ATTENDANCE_READ)
  @ResponseMessage('Feuille de présence récupérée avec succès.')
  @ApiOperation({ summary: "Consulter les présences d'une répétition" })
  async getRehearsalAttendance(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('rehearsalId', SafeUuidPipe) rehearsalId: string,
  ) {
    return this.attendanceService.getRehearsalAttendance(choirId, rehearsalId);
  }

  @Post('rehearsals/:rehearsalId/mark')
  @RequireChoirPermissions(ChoirPermission.ATTENDANCE_WRITE)
  @ResponseMessage('Présences enregistrées avec succès.')
  @ApiOperation({ summary: 'Enregistrer les présences pour une répétition' })
  async markAttendance(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('rehearsalId', SafeUuidPipe) rehearsalId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: MarkAttendanceBatchDto,
  ) {
    return this.attendanceService.markAttendanceBatch(
      choirId,
      rehearsalId,
      user.userId,
      dto,
    );
  }

  @Post('rehearsals/:rehearsalId/declare-absence')
  @RequireChoirPermissions(ChoirPermission.ATTENDANCE_READ)
  @ResponseMessage("Déclaration d'absence enregistrée.")
  @ApiOperation({ summary: 'Déclarer une absence pour une répétition' })
  async declareAbsence(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('rehearsalId', SafeUuidPipe) rehearsalId: string,
    @CurrentUser() user: AuthenticatedUser,
    @CurrentChoirContext() choirContext: ChoirContext,
    @Body() dto: DeclareAbsenceDto,
  ) {
    if (!choirContext.membership) {
      throw new AppException(
        PublicErrorMessages.FORBIDDEN,
        HttpStatus.FORBIDDEN,
        ErrorCode.CHOIR_MEMBERSHIP_REQUIRED,
      );
    }
    return this.attendanceService.declareAbsence(
      choirId,
      rehearsalId,
      choirContext.membership.id,
      user.userId,
      dto,
    );
  }

  @Get('declarations')
  @RequireChoirPermissions(ChoirPermission.ATTENDANCE_VALIDATE)
  @ResponseMessage("Déclarations d'absence récupérées avec succès.")
  @ApiOperation({ summary: "Lister les déclarations d'absence à valider" })
  async listDeclarations(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Query() query: ListDeclarationsQueryDto,
  ) {
    return this.attendanceService.listDeclarations(choirId, query);
  }

  @Patch('declarations/:declarationId/decide')
  @RequireChoirRoles(ChoirRole.PRESIDENT)
  @RequireChoirPermissions(ChoirPermission.ATTENDANCE_VALIDATE)
  @ResponseMessage('Décision sur le motif d’absence enregistrée.')
  @ApiOperation({
    summary: 'Valider (MV) ou rejeter (MNV/SA) un motif d’absence (Président)',
  })
  async decideDeclaration(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('declarationId', SafeUuidPipe) declarationId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: DecideAbsenceDto,
    @Req() req: RequestWithId,
  ) {
    return this.attendanceService.decideDeclaration(
      choirId,
      declarationId,
      user.userId,
      dto,
      { requestId: req.requestId, ipAddress: req.ip },
    );
  }

  @Get('declarations/:declarationId/history')
  @RequireChoirPermissions(ChoirPermission.ATTENDANCE_READ)
  @ResponseMessage('Historique des décisions récupéré avec succès.')
  @ApiOperation({
    summary: "Consulter l'historique des déclarations et décisions d'absence",
  })
  async getDeclarationHistory(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('declarationId', SafeUuidPipe) declarationId: string,
  ) {
    return this.attendanceService.getDeclarationHistory(choirId, declarationId);
  }
}
