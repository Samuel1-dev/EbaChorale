import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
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
  CreateSongTemplateDto,
  UpdateSongTemplateDto,
} from './dto/song-templates.dto';
import { SongTemplatesService } from './song-templates.service';

@ApiTags('Song Templates')
@ApiBearerAuth('JWT-auth')
@UseGuards(ChoirMembershipGuard)
@Controller('chorales/:choirId/song-templates')
export class SongTemplatesController {
  constructor(private readonly songTemplatesService: SongTemplatesService) {}

  @Get()
  @RequireChoirPermissions(ChoirPermission.MUSIC_READ)
  @ResponseMessage('Modèles de chants récupérés avec succès.')
  @ApiOperation({
    summary: 'Lister les modèles prédéfinis et personnalisés de la chorale',
  })
  async list(@Param('choirId', SafeUuidPipe) choirId: string) {
    return this.songTemplatesService.list(choirId);
  }

  @Post()
  @RequireChoirPermissions(ChoirPermission.SONG_TEMPLATE_WRITE)
  @ResponseMessage('Modèle de chant créé avec succès.')
  @ApiOperation({ summary: 'Créer un modèle de chant personnalisé' })
  async create(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateSongTemplateDto,
  ) {
    return this.songTemplatesService.create(choirId, user.userId, dto);
  }

  @Patch(':templateId')
  @RequireChoirPermissions(ChoirPermission.SONG_TEMPLATE_WRITE)
  @ResponseMessage('Modèle de chant mis à jour avec succès.')
  @ApiOperation({ summary: 'Modifier un modèle de chant personnalisé' })
  async update(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('templateId', SafeUuidPipe) templateId: string,
    @Body() dto: UpdateSongTemplateDto,
  ) {
    return this.songTemplatesService.update(choirId, templateId, dto);
  }

  @Delete(':templateId')
  @RequireChoirPermissions(ChoirPermission.SONG_TEMPLATE_WRITE)
  @ResponseMessage('Modèle de chant supprimé avec succès.')
  @ApiOperation({ summary: 'Supprimer un modèle de chant personnalisé' })
  async remove(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('templateId', SafeUuidPipe) templateId: string,
  ) {
    return this.songTemplatesService.remove(choirId, templateId);
  }
}
