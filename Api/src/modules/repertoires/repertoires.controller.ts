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
  AddSongToRepertoireDto,
  CreateRepertoireDto,
  ListRepertoiresQueryDto,
  ReorderRepertoireSongsDto,
  UpdateRepertoireDto,
  UpdateRepertoireSongDto,
} from './dto/repertoires.dto';
import { RepertoiresService } from './repertoires.service';

@ApiTags('Repertoires')
@ApiBearerAuth('JWT-auth')
@UseGuards(ChoirMembershipGuard)
@Controller('chorales/:choirId/repertoires')
export class RepertoiresController {
  constructor(private readonly repertoiresService: RepertoiresService) {}

  @Get()
  @RequireChoirPermissions(ChoirPermission.MUSIC_READ)
  @ResponseMessage('Répertoires récupérés avec succès.')
  @ApiOperation({ summary: 'Lister les répertoires de la chorale' })
  async list(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Query() query: ListRepertoiresQueryDto,
  ) {
    return this.repertoiresService.list(choirId, query);
  }

  @Get(':repertoireId')
  @RequireChoirPermissions(ChoirPermission.MUSIC_READ)
  @ResponseMessage('Répertoire récupéré avec succès.')
  @ApiOperation({
    summary: "Consulter un répertoire et ses copies indépendantes de chants",
  })
  async getById(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('repertoireId', SafeUuidPipe) repertoireId: string,
  ) {
    return this.repertoiresService.getById(choirId, repertoireId);
  }

  @Post()
  @RequireChoirPermissions(ChoirPermission.REPERTOIRE_WRITE)
  @ResponseMessage('Répertoire créé avec succès.')
  @ApiOperation({ summary: 'Créer un répertoire rattaché à un type' })
  async create(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateRepertoireDto,
  ) {
    return this.repertoiresService.create(choirId, user.userId, dto);
  }

  @Patch(':repertoireId')
  @RequireChoirPermissions(ChoirPermission.REPERTOIRE_WRITE)
  @ResponseMessage('Répertoire mis à jour avec succès.')
  @ApiOperation({ summary: 'Modifier les informations musicales du répertoire' })
  async update(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('repertoireId', SafeUuidPipe) repertoireId: string,
    @Body() dto: UpdateRepertoireDto,
  ) {
    return this.repertoiresService.update(choirId, repertoireId, dto);
  }

  @Delete(':repertoireId')
  @RequireChoirPermissions(ChoirPermission.REPERTOIRE_WRITE)
  @ResponseMessage('Répertoire supprimé avec succès.')
  @ApiOperation({ summary: 'Supprimer un répertoire' })
  async remove(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('repertoireId', SafeUuidPipe) repertoireId: string,
  ) {
    return this.repertoiresService.remove(choirId, repertoireId);
  }

  @Post(':repertoireId/songs')
  @RequireChoirPermissions(ChoirPermission.REPERTOIRE_WRITE)
  @ResponseMessage('Chant ajouté au répertoire (copie indépendante).')
  @ApiOperation({
    summary:
      'Ajouter un chant (copié depuis la bibliothèque centrale ou saisi) dans le répertoire',
  })
  async addSong(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('repertoireId', SafeUuidPipe) repertoireId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AddSongToRepertoireDto,
  ) {
    return this.repertoiresService.addSongCopy(
      choirId,
      repertoireId,
      user.userId,
      dto,
    );
  }

  @Patch(':repertoireId/songs/reorder')
  @RequireChoirPermissions(ChoirPermission.REPERTOIRE_WRITE)
  @ResponseMessage('Ordre des chants du répertoire mis à jour.')
  @ApiOperation({ summary: 'Réorganiser les chants du répertoire' })
  async reorderSongs(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('repertoireId', SafeUuidPipe) repertoireId: string,
    @Body() dto: ReorderRepertoireSongsDto,
  ) {
    return this.repertoiresService.reorderSongs(choirId, repertoireId, dto);
  }

  @Patch(':repertoireId/songs/:repertoireSongId')
  @RequireChoirPermissions(ChoirPermission.REPERTOIRE_WRITE)
  @ResponseMessage('Copie de chant dans le répertoire mise à jour.')
  @ApiOperation({
    summary:
      'Modifier une copie de chant dans un répertoire (sans impacter la bibliothèque centrale)',
  })
  async updateSong(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('repertoireId', SafeUuidPipe) repertoireId: string,
    @Param('repertoireSongId', SafeUuidPipe) repertoireSongId: string,
    @Body() dto: UpdateRepertoireSongDto,
  ) {
    return this.repertoiresService.updateSongCopy(
      choirId,
      repertoireId,
      repertoireSongId,
      dto,
    );
  }

  @Delete(':repertoireId/songs/:repertoireSongId')
  @RequireChoirPermissions(ChoirPermission.REPERTOIRE_WRITE)
  @ResponseMessage('Chant retiré du répertoire.')
  @ApiOperation({ summary: 'Retirer une copie de chant du répertoire' })
  async removeSong(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('repertoireId', SafeUuidPipe) repertoireId: string,
    @Param('repertoireSongId', SafeUuidPipe) repertoireSongId: string,
  ) {
    return this.repertoiresService.removeSongCopy(
      choirId,
      repertoireId,
      repertoireSongId,
    );
  }
}
