import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ChoirRole } from '@prisma/client';
import { ErrorCode, PublicErrorMessages } from '../../common/constants/error-codes';
import { SuperAdminOnly } from '../../common/decorators/choir-permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { AppException } from '../../common/exceptions/app.exception';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { RequestWithId } from '../../common/middleware/request-id.middleware';
import { SafeUuidPipe } from '../../common/pipes/safe-uuid.pipe';
import { UpdateMemberPermissionsDto } from '../memberships/dto/memberships.dto';
import { MembershipsService } from '../memberships/memberships.service';
import {
  CreateChoirProfileDto,
  UpdateChoirProfileDto,
  UpdateRolePermissionsDto,
} from '../roles/dto/roles.dto';
import { RolesService } from '../roles/roles.service';
import { AdminService } from './admin.service';
import {
  AdminAssignPresidentDto,
  AdminAuditLogsQueryDto,
  AdminListChoirMembershipsQueryDto,
  AdminListMembershipRequestsQueryDto,
  AdminListProfilesQueryDto,
  AdminListUsersQueryDto,
  AdminUpdateChoirDto,
  AdminUpdateMembershipDto,
  AdminUpdateUserStatusDto,
  AdminUpsertMembershipDto,
} from './dto/admin.dto';

@ApiTags('Admin (Back-office)')
@ApiBearerAuth('JWT-auth')
@SuperAdminOnly()
@Controller('admin')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly rolesService: RolesService,
    private readonly membershipsService: MembershipsService,
  ) {}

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

  @Get('profiles')
  @ResponseMessage('Profils et permissions récupérés avec succès.')
  @ApiOperation({
    summary: 'Lister tous les profils personnalisés (globaux et par chorale)',
  })
  async listProfiles(@Query() query: AdminListProfilesQueryDto) {
    return this.rolesService.listProfiles(query.choirId);
  }

  @Post('profiles')
  @ResponseMessage('Profil créé avec succès.')
  @ApiOperation({
    summary: 'Créer un profil global ou dédié à une chorale avec ses permissions',
  })
  async createProfile(
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: CreateChoirProfileDto,
    @Req() req: RequestWithId,
  ) {
    return this.rolesService.createProfile(admin.userId, dto, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
  }

  @Patch('profiles/:profileId')
  @ResponseMessage('Profil et permissions mis à jour avec succès.')
  @ApiOperation({
    summary:
      'Modifier un profil, son rôle de base et ses permissions (Admin général)',
  })
  async updateProfile(
    @Param('profileId', SafeUuidPipe) profileId: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: UpdateChoirProfileDto,
    @Req() req: RequestWithId,
  ) {
    return this.rolesService.updateProfile(profileId, admin.userId, dto, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
  }

  @Delete('profiles/:profileId')
  @ResponseMessage('Profil supprimé avec succès.')
  @ApiOperation({ summary: 'Supprimer un profil personnalisé' })
  async deleteProfile(
    @Param('profileId', SafeUuidPipe) profileId: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Req() req: RequestWithId,
  ) {
    return this.rolesService.deleteProfile(profileId, admin.userId, {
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

  @Get('chorales/:choirId/roles')
  @ResponseMessage('Rôles et permissions de la chorale récupérés avec succès.')
  @ApiOperation({
    summary: 'Consulter les rôles standards et profils d’une chorale',
  })
  async listChoirRoles(@Param('choirId', SafeUuidPipe) choirId: string) {
    return this.rolesService.listChoirRoles(choirId);
  }

  @Put('chorales/:choirId/roles/:role/permissions')
  @ResponseMessage('Permissions du rôle mises à jour avec succès.')
  @ApiOperation({
    summary:
      'Modifier les permissions d’un rôle standard pour une chorale (Admin général)',
  })
  async updateChoirRolePermissions(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('role') roleParam: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: UpdateRolePermissionsDto,
    @Req() req: RequestWithId,
  ) {
    if (!Object.values(ChoirRole).includes(roleParam as ChoirRole)) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_ERROR,
      );
    }

    return this.rolesService.updateRolePermissions(
      choirId,
      roleParam as ChoirRole,
      admin.userId,
      dto,
      { requestId: req.requestId, ipAddress: req.ip },
    );
  }

  @Get('memberships/requests')
  @ResponseMessage("Demandes d'adhésion récupérées avec succès.")
  @ApiOperation({
    summary:
      "Consulter toutes les demandes d'adhésion aux 3 chorales (Admin général)",
  })
  async listMembershipRequests(
    @Query() query: AdminListMembershipRequestsQueryDto,
  ) {
    return this.adminService.listMembershipRequests(query);
  }

  @Get('chorales/:choirId/memberships')
  @ResponseMessage('Membres et profils de la chorale récupérés.')
  @ApiOperation({
    summary: 'Lister les appartenances et profils d’une chorale',
  })
  async listChoirMemberships(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Query() query: AdminListChoirMembershipsQueryDto,
  ) {
    return this.adminService.listChoirMemberships(choirId, query);
  }

  @Put('chorales/:choirId/memberships')
  @ResponseMessage('Appartenance, profil et rôle mis à jour.')
  @ApiOperation({
    summary:
      'Ajouter ou compléter le profil/rôle d’un utilisateur dans une chorale (Admin général)',
  })
  async upsertChoirMembership(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: AdminUpsertMembershipDto,
    @Req() req: RequestWithId,
  ) {
    return this.adminService.upsertChoirMembership(choirId, admin.userId, dto, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
  }

  @Patch('chorales/:choirId/memberships/:membershipId')
  @ResponseMessage('Profil membre de la chorale complété / mis à jour.')
  @ApiOperation({
    summary:
      'Modifier le rôle, le profil, le pupitre ou le statut d’un membre (Admin général)',
  })
  async updateChoirMembership(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('membershipId', SafeUuidPipe) membershipId: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: AdminUpdateMembershipDto,
    @Req() req: RequestWithId,
  ) {
    return this.adminService.updateChoirMembership(
      choirId,
      membershipId,
      admin.userId,
      dto,
      { requestId: req.requestId, ipAddress: req.ip },
    );
  }

  @Delete('chorales/:choirId/memberships/:membershipId')
  @ResponseMessage('Membre retiré de la chorale avec succès.')
  @ApiOperation({
    summary:
      'Retirer un membre de la chorale tout en conservant son historique (Admin général)',
  })
  async removeChoirMembership(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('membershipId', SafeUuidPipe) membershipId: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Req() req: RequestWithId,
  ) {
    return this.adminService.removeChoirMembership(
      choirId,
      membershipId,
      admin.userId,
      { requestId: req.requestId, ipAddress: req.ip },
    );
  }

  @Put('chorales/:choirId/memberships/:membershipId/permissions')
  @ResponseMessage('Permissions individuelles du membre mises à jour.')
  @ApiOperation({
    summary:
      'Accorder ou retirer des permissions spécifiques à un membre (Admin général)',
  })
  async updateMemberPermissions(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('membershipId', SafeUuidPipe) membershipId: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: UpdateMemberPermissionsDto,
    @Req() req: RequestWithId,
  ) {
    return this.membershipsService.updateMemberPermissions(
      choirId,
      membershipId,
      admin.userId,
      true,
      dto,
      { requestId: req.requestId, ipAddress: req.ip },
    );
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
