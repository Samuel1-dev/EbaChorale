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
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { AppException } from '../../common/exceptions/app.exception';
import { ChoirMembershipGuard } from '../../common/guards/choir-membership.guard';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { RequestWithId } from '../../common/middleware/request-id.middleware';
import { SafeUuidPipe } from '../../common/pipes/safe-uuid.pipe';
import {
  CreateChoirProfileDto,
  UpdateChoirProfileDto,
  UpdateRolePermissionsDto,
} from './dto/roles.dto';
import { RolesService } from './roles.service';

@ApiTags('Roles & Permissions')
@ApiBearerAuth('JWT-auth')
@UseGuards(ChoirMembershipGuard)
@Controller('chorales/:choirId/roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  @RequireChoirPermissions(ChoirPermission.CHOIR_READ)
  @ResponseMessage('Rôles et permissions récupérés avec succès.')
  @ApiOperation({
    summary:
      'Consulter les rôles standards, les profils personnalisés et les permissions disponibles',
  })
  async listRoles(@Param('choirId', SafeUuidPipe) choirId: string) {
    return this.rolesService.listChoirRoles(choirId);
  }

  @Post('profiles')
  @RequireChoirRoles(ChoirRole.PRESIDENT)
  @RequireChoirPermissions(ChoirPermission.ROLE_ASSIGN)
  @ResponseMessage('Profil personnalisé créé pour la chorale.')
  @ApiOperation({
    summary:
      'Créer un profil personnalisé dans la chorale (Président ou Administrateur)',
  })
  async createChoirProfile(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateChoirProfileDto,
    @Req() req: RequestWithId,
  ) {
    return this.rolesService.createProfile(
      user.userId,
      { ...dto, choirId },
      { requestId: req.requestId, ipAddress: req.ip },
    );
  }

  @Patch('profiles/:profileId')
  @RequireChoirRoles(ChoirRole.PRESIDENT)
  @RequireChoirPermissions(ChoirPermission.ROLE_ASSIGN)
  @ResponseMessage('Profil personnalisé mis à jour.')
  @ApiOperation({
    summary:
      'Modifier un profil personnalisé de la chorale et ses permissions (Président ou Administrateur)',
  })
  async updateChoirProfile(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('profileId', SafeUuidPipe) profileId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateChoirProfileDto,
    @Req() req: RequestWithId,
  ) {
    return this.rolesService.updateProfile(
      profileId,
      user.userId,
      dto,
      { requestId: req.requestId, ipAddress: req.ip },
      choirId,
    );
  }

  @Delete('profiles/:profileId')
  @RequireChoirRoles(ChoirRole.PRESIDENT)
  @RequireChoirPermissions(ChoirPermission.ROLE_ASSIGN)
  @ResponseMessage('Profil personnalisé supprimé.')
  @ApiOperation({
    summary: 'Supprimer un profil personnalisé de la chorale',
  })
  async deleteChoirProfile(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('profileId', SafeUuidPipe) profileId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithId,
  ) {
    return this.rolesService.deleteProfile(
      profileId,
      user.userId,
      { requestId: req.requestId, ipAddress: req.ip },
      choirId,
    );
  }

  @Put(':role/permissions')
  @RequireChoirRoles(ChoirRole.PRESIDENT)
  @RequireChoirPermissions(ChoirPermission.ROLE_ASSIGN)
  @ResponseMessage('Permissions du profil mises à jour avec succès.')
  @ApiOperation({
    summary:
      "Configurer les permissions d'un rôle standard dans la chorale (Président ou Administrateur)",
  })
  async updateRolePermissions(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('role') roleParam: string,
    @CurrentUser() user: AuthenticatedUser,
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
      user.userId,
      dto,
      { requestId: req.requestId, ipAddress: req.ip },
    );
  }
}
