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
import { CreateThemeDto, UpdateThemeDto } from './dto/themes.dto';
import { ThemesService } from './themes.service';

@ApiTags('Themes')
@ApiBearerAuth('JWT-auth')
@UseGuards(ChoirMembershipGuard)
@Controller('chorales/:choirId/themes')
export class ThemesController {
  constructor(private readonly themesService: ThemesService) {}

  @Get()
  @RequireChoirPermissions(ChoirPermission.MUSIC_READ)
  @ResponseMessage('Thèmes récupérés avec succès.')
  @ApiOperation({ summary: 'Lister les thèmes de la chorale' })
  async list(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.themesService.list(choirId, query);
  }

  @Post()
  @RequireChoirPermissions(ChoirPermission.THEME_WRITE)
  @ResponseMessage('Thème créé avec succès.')
  @ApiOperation({ summary: 'Créer un thème dans la chorale' })
  async create(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateThemeDto,
  ) {
    return this.themesService.create(choirId, user.userId, dto);
  }

  @Patch(':themeId')
  @RequireChoirPermissions(ChoirPermission.THEME_WRITE)
  @ResponseMessage('Thème mis à jour avec succès.')
  @ApiOperation({ summary: 'Modifier un thème' })
  async update(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('themeId', SafeUuidPipe) themeId: string,
    @Body() dto: UpdateThemeDto,
  ) {
    return this.themesService.update(choirId, themeId, dto);
  }

  @Delete(':themeId')
  @RequireChoirPermissions(ChoirPermission.THEME_WRITE)
  @ResponseMessage('Thème supprimé avec succès.')
  @ApiOperation({ summary: 'Supprimer un thème inutilisé' })
  async remove(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('themeId', SafeUuidPipe) themeId: string,
  ) {
    return this.themesService.remove(choirId, themeId);
  }
}
