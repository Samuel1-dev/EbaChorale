import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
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
import { UpdateRolePermissionsDto } from './dto/roles.dto';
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
      'Consulter les rôles standards et les permissions disponibles pour la chorale',
  })
  async listRoles(@Param('choirId', SafeUuidPipe) choirId: string) {
    return this.rolesService.listChoirRoles(choirId);
  }

  @Put(':role/permissions')
  @RequireChoirRoles(ChoirRole.PRESIDENT)
  @RequireChoirPermissions(ChoirPermission.ROLE_ASSIGN)
  @ResponseMessage('Permissions du rôle mises à jour avec succès.')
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
