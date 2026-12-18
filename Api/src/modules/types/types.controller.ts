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
import { ChoirMembershipGuard } from '../../common/guards/choir-membership.guard';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { SafeUuidPipe } from '../../common/pipes/safe-uuid.pipe';
import {
  CreateMusicTypeDto,
  ListTypesQueryDto,
  UpdateMusicTypeDto,
} from './dto/types.dto';
import { TypesService } from './types.service';

@ApiTags('Types')
@ApiBearerAuth('JWT-auth')
@UseGuards(ChoirMembershipGuard)
@Controller('chorales/:choirId/types')
export class TypesController {
  constructor(private readonly typesService: TypesService) {}

  @Get()
  @RequireChoirPermissions(ChoirPermission.MUSIC_READ)
  @ResponseMessage('Types récupérés avec succès.')
  @ApiOperation({ summary: 'Lister les types rattachés aux thèmes' })
  async list(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Query() query: ListTypesQueryDto,
  ) {
    return this.typesService.list(choirId, query);
  }

  @Post()
  @RequireChoirPermissions(ChoirPermission.TYPE_WRITE)
  @ResponseMessage('Type créé avec succès.')
  @ApiOperation({ summary: 'Créer un type rattaché à un thème' })
  async create(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateMusicTypeDto,
  ) {
    return this.typesService.create(choirId, user.userId, dto);
  }

  @Patch(':typeId')
  @RequireChoirPermissions(ChoirPermission.TYPE_WRITE)
  @ResponseMessage('Type mis à jour avec succès.')
  @ApiOperation({ summary: 'Modifier un type' })
  async update(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('typeId', SafeUuidPipe) typeId: string,
    @Body() dto: UpdateMusicTypeDto,
  ) {
    return this.typesService.update(choirId, typeId, dto);
  }

  @Delete(':typeId')
  @RequireChoirPermissions(ChoirPermission.TYPE_WRITE)
  @ResponseMessage('Type supprimé avec succès.')
  @ApiOperation({ summary: 'Supprimer un type inutilisé' })
  async remove(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('typeId', SafeUuidPipe) typeId: string,
  ) {
    return this.typesService.remove(choirId, typeId);
  }
}
