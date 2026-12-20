import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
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
import { ChoirPermission } from '../../common/constants/permissions';
import {
  RequireChoirPermissions,
  RequireChoirRoles,
} from '../../common/decorators/choir-permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { ChoirMembershipGuard } from '../../common/guards/choir-membership.guard';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { RequestWithId } from '../../common/middleware/request-id.middleware';
import { SafeUuidPipe } from '../../common/pipes/safe-uuid.pipe';
import {
  ApproveMembershipDto,
  AssignMembershipRoleDto,
  ListMembershipsQueryDto,
  RejectMembershipDto,
  RequestMembershipDto,
  UpdateMemberPermissionsDto,
  UpdateMembershipStatusDto,
} from './dto/memberships.dto';
import { MembershipsService } from './memberships.service';

@ApiTags('Memberships')
@ApiBearerAuth('JWT-auth')
@Controller()
export class MembershipsController {
  constructor(private readonly membershipsService: MembershipsService) {}

  @Get('memberships/me')
  @ResponseMessage('Appartenances récupérées avec succès.')
  @ApiOperation({
    summary: "Consulter toutes mes appartenances aux chorales",
  })
  async listMyMemberships(@CurrentUser() user: AuthenticatedUser) {
    return this.membershipsService.listMyMemberships(user.userId);
  }

  @Post('chorales/:choirId/memberships/request')
  @ResponseMessage("Demande d'adhésion envoyée avec succès.")
  @ApiOperation({
    summary: "Demander à rejoindre une chorale (soumis à validation du Président)",
  })
  async requestMembership(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RequestMembershipDto,
    @Req() req: RequestWithId,
  ) {
    return this.membershipsService.requestMembership(choirId, user.userId, dto, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
  }

  @Get('chorales/:choirId/memberships/requests')
  @UseGuards(ChoirMembershipGuard)
  @RequireChoirPermissions(ChoirPermission.MEMBERSHIP_MANAGE)
  @ResponseMessage("Demandes d'adhésion récupérées avec succès.")
  @ApiOperation({
    summary: "Lister les demandes d'adhésion de la chorale (Président)",
  })
  async listRequests(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Query() query: ListMembershipsQueryDto,
  ) {
    return this.membershipsService.listChoirMembershipRequests(choirId, query);
  }

  @Patch('chorales/:choirId/memberships/:membershipId/approve')
  @UseGuards(ChoirMembershipGuard)
  @RequireChoirPermissions(ChoirPermission.MEMBERSHIP_MANAGE)
  @ResponseMessage("Demande d'adhésion acceptée avec succès.")
  @ApiOperation({
    summary: "Accepter une demande d'adhésion (Président)",
  })
  async approveMembership(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('membershipId', SafeUuidPipe) membershipId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ApproveMembershipDto,
    @Req() req: RequestWithId,
  ) {
    return this.membershipsService.approveMembership(
      choirId,
      membershipId,
      user.userId,
      dto,
      { requestId: req.requestId, ipAddress: req.ip },
    );
  }

  @Patch('chorales/:choirId/memberships/:membershipId/reject')
  @UseGuards(ChoirMembershipGuard)
  @RequireChoirPermissions(ChoirPermission.MEMBERSHIP_MANAGE)
  @ResponseMessage("Demande d'adhésion refusée.")
  @ApiOperation({
    summary: "Refuser une demande d'adhésion (Président)",
  })
  async rejectMembership(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('membershipId', SafeUuidPipe) membershipId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RejectMembershipDto,
    @Req() req: RequestWithId,
  ) {
    return this.membershipsService.rejectMembership(
      choirId,
      membershipId,
      user.userId,
      dto,
      { requestId: req.requestId, ipAddress: req.ip },
    );
  }

  @Patch('chorales/:choirId/memberships/:membershipId/status')
  @UseGuards(ChoirMembershipGuard)
  @RequireChoirPermissions(ChoirPermission.MEMBERSHIP_MANAGE)
  @ResponseMessage('Statut du membre mis à jour avec succès.')
  @ApiOperation({ summary: 'Activer ou suspendre un membre de la chorale' })
  async updateStatus(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('membershipId', SafeUuidPipe) membershipId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateMembershipStatusDto,
    @Req() req: RequestWithId,
  ) {
    return this.membershipsService.updateMembershipStatus(
      choirId,
      membershipId,
      user.userId,
      user.isSuperAdmin,
      dto,
      { requestId: req.requestId, ipAddress: req.ip },
    );
  }

  @Patch('chorales/:choirId/memberships/:membershipId/role')
  @UseGuards(ChoirMembershipGuard)
  @RequireChoirPermissions(ChoirPermission.ROLE_ASSIGN)
  @ResponseMessage('Fonction et profil attribués au membre avec succès.')
  @ApiOperation({
    summary:
      'Attribuer une fonction et/ou un profil personnalisé à un membre de la chorale (Président)',
  })
  async assignRole(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('membershipId', SafeUuidPipe) membershipId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AssignMembershipRoleDto,
    @Req() req: RequestWithId,
  ) {
    return this.membershipsService.assignRole(
      choirId,
      membershipId,
      user.userId,
      user.isSuperAdmin,
      dto,
      { requestId: req.requestId, ipAddress: req.ip },
    );
  }

  @Get('chorales/:choirId/memberships/:membershipId/permissions')
  @UseGuards(ChoirMembershipGuard)
  @RequireChoirPermissions(ChoirPermission.ROLE_ASSIGN)
  @ResponseMessage('Permissions effectives du membre récupérées avec succès.')
  @ApiOperation({
    summary:
      'Consulter le rôle, le profil et les permissions effectives d’un membre de la chorale',
  })
  async getMemberPermissions(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('membershipId', SafeUuidPipe) membershipId: string,
  ) {
    return this.membershipsService.getMemberPermissions(choirId, membershipId);
  }

  @Patch('chorales/:choirId/memberships/:membershipId/permissions')
  @UseGuards(ChoirMembershipGuard)
  @RequireChoirPermissions(ChoirPermission.ROLE_ASSIGN)
  @ResponseMessage('Permissions du membre mises à jour avec succès.')
  @ApiOperation({
    summary:
      'Accorder ou retirer des permissions individuelles à un membre de la chorale (Président)',
  })
  async updateMemberPermissions(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('membershipId', SafeUuidPipe) membershipId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateMemberPermissionsDto,
    @Req() req: RequestWithId,
  ) {
    return this.membershipsService.updateMemberPermissions(
      choirId,
      membershipId,
      user.userId,
      user.isSuperAdmin,
      dto,
      { requestId: req.requestId, ipAddress: req.ip },
    );
  }

  @Post('chorales/:choirId/memberships/leave')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ChoirMembershipGuard)
  @ResponseMessage('Vous avez quitté la chorale.')
  @ApiOperation({ summary: 'Quitter une chorale' })
  async leaveChoir(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithId,
  ) {
    return this.membershipsService.leaveChoir(choirId, user.userId, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
  }

  @Delete('chorales/:choirId/memberships/:membershipId')
  @UseGuards(ChoirMembershipGuard)
  @RequireChoirRoles(ChoirRole.PRESIDENT)
  @RequireChoirPermissions(ChoirPermission.MEMBERSHIP_MANAGE)
  @ResponseMessage('Membre retiré de la chorale avec succès.')
  @ApiOperation({
    summary:
      'Retirer un membre de la chorale tout en conservant son historique (Président)',
  })
  async removeMember(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('membershipId', SafeUuidPipe) membershipId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithId,
  ) {
    return this.membershipsService.removeMember(
      choirId,
      membershipId,
      user.userId,
      user.isSuperAdmin,
      { requestId: req.requestId, ipAddress: req.ip },
    );
  }
}
