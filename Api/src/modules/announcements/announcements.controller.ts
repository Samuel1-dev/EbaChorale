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
import { AnnouncementsService } from './announcements.service';
import {
  CreateAnnouncementDto,
  UpdateAnnouncementDto,
} from './dto/announcements.dto';

@ApiTags('Announcements')
@ApiBearerAuth('JWT-auth')
@UseGuards(ChoirMembershipGuard)
@Controller('chorales/:choirId/announcements')
export class AnnouncementsController {
  constructor(private readonly announcementsService: AnnouncementsService) {}

  @Get()
  @RequireChoirPermissions(ChoirPermission.ANNOUNCEMENT_READ)
  @ResponseMessage('Annonces récupérées avec succès.')
  @ApiOperation({ summary: 'Consulter les annonces de la chorale' })
  async list(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.announcementsService.list(choirId, query);
  }

  @Get(':announcementId')
  @RequireChoirPermissions(ChoirPermission.ANNOUNCEMENT_READ)
  @ResponseMessage('Annonce récupérée avec succès.')
  @ApiOperation({ summary: "Consulter le détail d'une annonce" })
  async getById(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('announcementId', SafeUuidPipe) announcementId: string,
  ) {
    return this.announcementsService.getById(choirId, announcementId);
  }

  @Post()
  @RequireChoirPermissions(ChoirPermission.ANNOUNCEMENT_WRITE)
  @ResponseMessage('Annonce publiée avec succès.')
  @ApiOperation({ summary: 'Publier une annonce (tous responsables)' })
  async create(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateAnnouncementDto,
  ) {
    return this.announcementsService.create(choirId, user.userId, dto);
  }

  @Patch(':announcementId')
  @RequireChoirPermissions(ChoirPermission.ANNOUNCEMENT_WRITE)
  @ResponseMessage('Annonce mise à jour avec succès.')
  @ApiOperation({ summary: 'Modifier ou archiver une annonce' })
  async update(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('announcementId', SafeUuidPipe) announcementId: string,
    @Body() dto: UpdateAnnouncementDto,
  ) {
    return this.announcementsService.update(choirId, announcementId, dto);
  }

  @Delete(':announcementId')
  @RequireChoirPermissions(ChoirPermission.ANNOUNCEMENT_WRITE)
  @ResponseMessage('Annonce supprimée avec succès.')
  @ApiOperation({ summary: 'Supprimer une annonce' })
  async remove(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('announcementId', SafeUuidPipe) announcementId: string,
  ) {
    return this.announcementsService.remove(choirId, announcementId);
  }
}
