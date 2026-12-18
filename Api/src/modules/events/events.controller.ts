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
import {
  AddEventProgramItemDto,
  CreateEventDto,
  CreateEventRubricDto,
  UpdateEventDto,
  UpdateEventRubricDto,
} from './dto/events.dto';
import { EventsService } from './events.service';

@ApiTags('Events')
@ApiBearerAuth('JWT-auth')
@UseGuards(ChoirMembershipGuard)
@Controller('chorales/:choirId/events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get()
  @RequireChoirPermissions(ChoirPermission.EVENT_READ)
  @ResponseMessage('Événements récupérés avec succès.')
  @ApiOperation({ summary: 'Lister les événements de la chorale' })
  async list(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.eventsService.list(choirId, query);
  }

  @Get('history/programs')
  @RequireChoirPermissions(ChoirPermission.EVENT_READ)
  @ResponseMessage('Historique musical des événements récupéré avec succès.')
  @ApiOperation({
    summary:
      "Consulter l'historique du programme musical (conservé même après suppression d'un événement)",
  })
  async getProgramHistory(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.eventsService.getProgramHistory(choirId, query);
  }

  @Get(':eventId')
  @RequireChoirPermissions(ChoirPermission.EVENT_READ)
  @ResponseMessage('Événement récupéré avec succès.')
  @ApiOperation({ summary: "Consulter un événement et ses rubriques propres" })
  async getById(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('eventId', SafeUuidPipe) eventId: string,
  ) {
    return this.eventsService.getById(choirId, eventId);
  }

  @Post()
  @RequireChoirPermissions(ChoirPermission.EVENT_WRITE)
  @ResponseMessage('Événement créé avec succès.')
  @ApiOperation({ summary: 'Créer un événement' })
  async create(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateEventDto,
  ) {
    return this.eventsService.create(choirId, user.userId, dto);
  }

  @Patch(':eventId')
  @RequireChoirPermissions(ChoirPermission.EVENT_WRITE)
  @ResponseMessage('Événement mis à jour avec succès.')
  @ApiOperation({ summary: 'Modifier un événement' })
  async update(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('eventId', SafeUuidPipe) eventId: string,
    @Body() dto: UpdateEventDto,
  ) {
    return this.eventsService.update(choirId, eventId, dto);
  }

  @Delete(':eventId')
  @RequireChoirPermissions(ChoirPermission.EVENT_WRITE)
  @ResponseMessage(
    "Événement supprimé. L'historique du programme musical est conservé.",
  )
  @ApiOperation({
    summary:
      "Supprimer un événement en conservant l'historique du programme musical",
  })
  async remove(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('eventId', SafeUuidPipe) eventId: string,
  ) {
    return this.eventsService.remove(choirId, eventId);
  }

  @Post(':eventId/rubrics')
  @RequireChoirPermissions(ChoirPermission.EVENT_WRITE)
  @ResponseMessage('Rubrique propre ajoutée à l’événement.')
  @ApiOperation({ summary: "Ajouter une rubrique spécifique à l'événement" })
  async addRubric(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('eventId', SafeUuidPipe) eventId: string,
    @Body() dto: CreateEventRubricDto,
  ) {
    return this.eventsService.addRubric(choirId, eventId, dto);
  }

  @Patch(':eventId/rubrics/:rubricId')
  @RequireChoirPermissions(ChoirPermission.EVENT_WRITE)
  @ResponseMessage("Rubrique de l'événement mise à jour.")
  @ApiOperation({ summary: "Modifier une rubrique propre de l'événement" })
  async updateRubric(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('eventId', SafeUuidPipe) eventId: string,
    @Param('rubricId', SafeUuidPipe) rubricId: string,
    @Body() dto: UpdateEventRubricDto,
  ) {
    return this.eventsService.updateRubric(choirId, eventId, rubricId, dto);
  }

  @Delete(':eventId/rubrics/:rubricId')
  @RequireChoirPermissions(ChoirPermission.EVENT_WRITE)
  @ResponseMessage("Rubrique de l'événement supprimée.")
  @ApiOperation({ summary: "Supprimer une rubrique vide d'un événement" })
  async removeRubric(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('eventId', SafeUuidPipe) eventId: string,
    @Param('rubricId', SafeUuidPipe) rubricId: string,
  ) {
    return this.eventsService.removeRubric(choirId, eventId, rubricId);
  }

  @Post(':eventId/rubrics/:rubricId/items')
  @RequireChoirPermissions(ChoirPermission.EVENT_PROGRAM_WRITE)
  @ResponseMessage('Élément ajouté au programme musical de l’événement.')
  @ApiOperation({ summary: 'Ajouter un chant ou répertoire dans une rubrique' })
  async addProgramItem(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('eventId', SafeUuidPipe) eventId: string,
    @Param('rubricId', SafeUuidPipe) rubricId: string,
    @Body() dto: AddEventProgramItemDto,
  ) {
    return this.eventsService.addProgramItem(choirId, eventId, rubricId, dto);
  }

  @Delete(':eventId/program-items/:itemId')
  @RequireChoirPermissions(ChoirPermission.EVENT_PROGRAM_WRITE)
  @ResponseMessage("Élément retiré du programme de l'événement.")
  @ApiOperation({ summary: 'Retirer un élément du programme musical' })
  async removeProgramItem(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('eventId', SafeUuidPipe) eventId: string,
    @Param('itemId', SafeUuidPipe) itemId: string,
  ) {
    return this.eventsService.removeProgramItem(choirId, eventId, itemId);
  }
}
