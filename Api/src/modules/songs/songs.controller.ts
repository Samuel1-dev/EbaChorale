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
import { CreateSongDto, ListSongsQueryDto, UpdateSongDto } from './dto/songs.dto';
import { SongsService } from './songs.service';

@ApiTags('Songs')
@ApiBearerAuth('JWT-auth')
@UseGuards(ChoirMembershipGuard)
@Controller('chorales/:choirId/songs')
export class SongsController {
  constructor(private readonly songsService: SongsService) {}

  @Get()
  @RequireChoirPermissions(ChoirPermission.MUSIC_READ)
  @ResponseMessage('Bibliothèque centrale des chants récupérée avec succès.')
  @ApiOperation({ summary: 'Lister les chants de la bibliothèque centrale' })
  async list(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Query() query: ListSongsQueryDto,
  ) {
    return this.songsService.list(choirId, query);
  }

  @Get(':songId')
  @RequireChoirPermissions(ChoirPermission.MUSIC_READ)
  @ResponseMessage('Chant récupéré avec succès.')
  @ApiOperation({ summary: "Consulter un chant de la bibliothèque centrale" })
  async getById(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('songId', SafeUuidPipe) songId: string,
  ) {
    return this.songsService.getById(choirId, songId);
  }

  @Post()
  @RequireChoirPermissions(ChoirPermission.SONG_WRITE)
  @ResponseMessage('Chant ajouté à la bibliothèque centrale avec succès.')
  @ApiOperation({ summary: 'Créer un chant dans la bibliothèque centrale' })
  async create(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateSongDto,
  ) {
    return this.songsService.create(choirId, user.userId, dto);
  }

  @Patch(':songId')
  @RequireChoirPermissions(ChoirPermission.SONG_WRITE)
  @ResponseMessage('Chant mis à jour avec succès.')
  @ApiOperation({
    summary:
      'Modifier un chant central (sans modifier les copies dans les répertoires)',
  })
  async update(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('songId', SafeUuidPipe) songId: string,
    @Body() dto: UpdateSongDto,
  ) {
    return this.songsService.update(choirId, songId, dto);
  }

  @Delete(':songId')
  @RequireChoirPermissions(ChoirPermission.SONG_WRITE)
  @ResponseMessage('Chant supprimé de la bibliothèque centrale.')
  @ApiOperation({
    summary:
      'Supprimer un chant central (les copies dans les répertoires restent conservées)',
  })
  async remove(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('songId', SafeUuidPipe) songId: string,
  ) {
    return this.songsService.remove(choirId, songId);
  }
}
