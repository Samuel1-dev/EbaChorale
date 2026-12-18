import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SuperAdminOnly } from '../../common/decorators/choir-permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { RequestWithId } from '../../common/middleware/request-id.middleware';
import { SafeUuidPipe } from '../../common/pipes/safe-uuid.pipe';
import { AdminService } from './admin.service';
import {
  AdminAssignPresidentDto,
  AdminAuditLogsQueryDto,
  AdminListUsersQueryDto,
  AdminUpdateChoirDto,
  AdminUpdateUserStatusDto,
} from './dto/admin.dto';

@ApiTags('Admin (Back-office)')
@ApiBearerAuth('JWT-auth')
@SuperAdminOnly()
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard')
  @ResponseMessage('Tableau de bord administrateur récupéré avec succès.')
  @ApiOperation({ summary: 'Vue globale de la plateforme (Admin général)' })
  async getDashboard() {
    return this.adminService.getDashboard();
  }

  @Get('users')
  @ResponseMessage('Comptes utilisateurs récupérés avec succès.')
  @ApiOperation({ summary: 'Lister tous les comptes utilisateurs' })
  async listUsers(@Query() query: AdminListUsersQueryDto) {
    return this.adminService.listUsers(query);
  }

  @Patch('users/:userId/status')
  @ResponseMessage('Statut du compte utilisateur mis à jour.')
  @ApiOperation({ summary: 'Activer ou désactiver un compte utilisateur' })
  async updateUserStatus(
    @Param('userId', SafeUuidPipe) targetUserId: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: AdminUpdateUserStatusDto,
    @Req() req: RequestWithId,
  ) {
    return this.adminService.updateUserStatus(targetUserId, admin.userId, dto, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
  }

  @Delete('users/:userId')
  @ResponseMessage(
    'Compte utilisateur supprimé définitivement avec préservation des historiques.',
  )
  @ApiOperation({
    summary:
      'Supprimer définitivement un compte utilisateur en préservant les historiques métier',
  })
  async deleteUser(
    @Param('userId', SafeUuidPipe) targetUserId: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Req() req: RequestWithId,
  ) {
    return this.adminService.permanentlyDeleteUser(targetUserId, admin.userId, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
  }

  @Get('chorales')
  @ResponseMessage('Chorales récupérées avec succès.')
  @ApiOperation({ summary: 'Consulter les chorales et statistiques globales' })
  async listChoirs() {
    return this.adminService.listChoirs();
  }

  @Patch('chorales/:choirId')
  @ResponseMessage('Chorale mise à jour par l’administrateur.')
  @ApiOperation({ summary: 'Modifier les paramètres globaux d’une chorale' })
  async updateChoir(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: AdminUpdateChoirDto,
    @Req() req: RequestWithId,
  ) {
    return this.adminService.updateChoir(choirId, admin.userId, dto, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
  }

  @Post('chorales/:choirId/assign-president')
  @ResponseMessage('Président assigné à la chorale avec succès.')
  @ApiOperation({
    summary: 'Désigner ou nommer le Président d’une chorale (Admin général)',
  })
  async assignPresident(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: AdminAssignPresidentDto,
    @Req() req: RequestWithId,
  ) {
    return this.adminService.assignChoirPresident(choirId, admin.userId, dto, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
  }

  @Get('audit-logs')
  @ResponseMessage("Journaux d'audit récupérés avec succès.")
  @ApiOperation({ summary: "Consulter les journaux d'audit des opérations sensibles" })
  async listAuditLogs(@Query() query: AdminAuditLogsQueryDto) {
    return this.adminService.listAuditLogs(query);
  }
}
