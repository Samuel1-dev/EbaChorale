import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ChoirPermission } from '../../common/constants/permissions';
import { RequireChoirPermissions } from '../../common/decorators/choir-permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { ChoirMembershipGuard } from '../../common/guards/choir-membership.guard';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { SafeUuidPipe } from '../../common/pipes/safe-uuid.pipe';
import {
  ListMembersQueryDto,
  UpdateMyChoirProfileDto,
} from './dto/members.dto';
import { MembersService } from './members.service';

@ApiTags('Members')
@ApiBearerAuth('JWT-auth')
@UseGuards(ChoirMembershipGuard)
@Controller('chorales/:choirId/members')
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

  @Get()
  @RequireChoirPermissions(ChoirPermission.MEMBER_READ)
  @ResponseMessage('Liste des membres de la chorale récupérée avec succès.')
  @ApiOperation({ summary: 'Consulter les membres actifs de la chorale' })
  async listMembers(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Query() query: ListMembersQueryDto,
  ) {
    return this.membersService.listChoirMembers(choirId, query);
  }

  @Patch('me')
  @ResponseMessage('Profil dans la chorale mis à jour avec succès.')
  @ApiOperation({
    summary: 'Mettre à jour son propre profil spécifique dans la chorale',
  })
  async updateMyChoirProfile(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateMyChoirProfileDto,
  ) {
    return this.membersService.updateMyChoirProfile(choirId, user.userId, dto);
  }

  @Get(':membershipId')
  @RequireChoirPermissions(ChoirPermission.MEMBER_READ)
  @ResponseMessage('Fiche du membre récupérée avec succès.')
  @ApiOperation({ summary: "Consulter la fiche d'un membre de la chorale" })
  async getMember(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('membershipId', SafeUuidPipe) membershipId: string,
  ) {
    return this.membersService.getChoirMember(choirId, membershipId);
  }
}
