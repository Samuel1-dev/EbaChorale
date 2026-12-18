import { Body, Controller, Get, Patch, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { RequestWithId } from '../../common/middleware/request-id.middleware';
import { ChangePasswordDto, UpdateMyProfileDto } from './dto/users.dto';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth('JWT-auth')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ResponseMessage('Profil utilisateur récupéré avec succès.')
  @ApiOperation({ summary: 'Consulter son profil global et ses appartenances' })
  async getMe(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.getMyProfile(user.userId);
  }

  @Patch('me')
  @ResponseMessage('Profil utilisateur mis à jour avec succès.')
  @ApiOperation({ summary: 'Mettre à jour ses informations personnelles' })
  async updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateMyProfileDto,
  ) {
    return this.usersService.updateMyProfile(user.userId, dto);
  }

  @Patch('me/password')
  @ResponseMessage('Mot de passe modifié avec succès.')
  @ApiOperation({
    summary:
      'Modifier son mot de passe et révoquer les autres sessions actives',
  })
  async changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChangePasswordDto,
    @Req() req: RequestWithId,
  ) {
    return this.usersService.changePassword(user.userId, user.sessionId, dto, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
  }
}
