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
import { CultesService } from './cultes.service';
import {
  AddCulteProgramItemDto,
  CreateCulteProgramDto,
  CreateCulteRubricTemplateDto,
  ReorderCulteRubricsDto,
  UpdateCulteProgramDto,
  UpdateCulteRubricTemplateDto,
} from './dto/cultes.dto';

@ApiTags('Cultes')
@ApiBearerAuth('JWT-auth')
@UseGuards(ChoirMembershipGuard)
@Controller('chorales/:choirId/cultes')
export class CultesController {
  constructor(private readonly cultesService: CultesService) {}

  @Get('rubrics')
  @RequireChoirPermissions(ChoirPermission.CULTE_READ)
  @ResponseMessage('Rubriques communes de culte récupérées avec succès.')
  @ApiOperation({ summary: 'Lister les rubriques communes de culte' })
  async listCommonRubrics(@Param('choirId', SafeUuidPipe) choirId: string) {
    return this.cultesService.listCommonRubrics(choirId);
  }

  @Post('rubrics')
  @RequireChoirPermissions(ChoirPermission.CULTE_RUBRIC_WRITE)
  @ResponseMessage('Rubrique commune créée avec succès.')
  @ApiOperation({
    summary: 'Créer une rubrique commune (Président ou Chef d’orchestre)',
  })
  async createCommonRubric(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateCulteRubricTemplateDto,
  ) {
    return this.cultesService.createCommonRubric(choirId, user.userId, dto);
  }

  @Patch('rubrics/reorder')
  @RequireChoirPermissions(ChoirPermission.CULTE_RUBRIC_WRITE)
  @ResponseMessage('Ordre des rubriques communes mis à jour.')
  @ApiOperation({
    summary: 'Réorganiser les rubriques communes (pour les futurs cultes)',
  })
  async reorderCommonRubrics(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Body() dto: ReorderCulteRubricsDto,
  ) {
    return this.cultesService.reorderCommonRubrics(choirId, dto);
  }

  @Patch('rubrics/:rubricId')
  @RequireChoirPermissions(ChoirPermission.CULTE_RUBRIC_WRITE)
  @ResponseMessage('Rubrique commune mise à jour.')
  @ApiOperation({
    summary: 'Modifier une rubrique commune (sans modifier l’historique)',
  })
  async updateCommonRubric(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('rubricId', SafeUuidPipe) rubricId: string,
    @Body() dto: UpdateCulteRubricTemplateDto,
  ) {
    return this.cultesService.updateCommonRubric(choirId, rubricId, dto);
  }

  @Delete('rubrics/:rubricId')
  @RequireChoirPermissions(ChoirPermission.CULTE_RUBRIC_WRITE)
  @ResponseMessage('Rubrique commune désactivée pour les futurs cultes.')
  @ApiOperation({ summary: 'Supprimer une rubrique commune pour les futurs cultes' })
  async removeCommonRubric(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('rubricId', SafeUuidPipe) rubricId: string,
  ) {
    return this.cultesService.removeCommonRubric(choirId, rubricId);
  }

  @Get()
  @RequireChoirPermissions(ChoirPermission.CULTE_READ)
  @ResponseMessage('Programmes de culte récupérés avec succès.')
  @ApiOperation({ summary: 'Lister les programmes de culte' })
  async listPrograms(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.cultesService.listPrograms(choirId, query);
  }

  @Get(':culteId')
  @RequireChoirPermissions(ChoirPermission.CULTE_READ)
  @ResponseMessage('Programme de culte récupéré avec succès.')
  @ApiOperation({ summary: "Consulter un programme de culte détaillé" })
  async getProgram(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('culteId', SafeUuidPipe) culteId: string,
  ) {
    return this.cultesService.getProgram(choirId, culteId);
  }

  @Post()
  @RequireChoirPermissions(ChoirPermission.CULTE_WRITE)
  @ResponseMessage('Programme de culte créé avec succès.')
  @ApiOperation({ summary: 'Créer un programme de culte (Président)' })
  async createProgram(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateCulteProgramDto,
  ) {
    return this.cultesService.createProgram(choirId, user.userId, dto);
  }

  @Patch(':culteId')
  @RequireChoirPermissions(ChoirPermission.CULTE_WRITE)
  @ResponseMessage('Programme de culte mis à jour.')
  @ApiOperation({ summary: 'Modifier un programme de culte (Président)' })
  async updateProgram(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('culteId', SafeUuidPipe) culteId: string,
    @Body() dto: UpdateCulteProgramDto,
  ) {
    return this.cultesService.updateProgram(choirId, culteId, dto);
  }

  @Delete(':culteId')
  @RequireChoirPermissions(ChoirPermission.CULTE_WRITE)
  @ResponseMessage('Programme de culte supprimé.')
  @ApiOperation({ summary: 'Supprimer un programme de culte (Président)' })
  async removeProgram(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('culteId', SafeUuidPipe) culteId: string,
  ) {
    return this.cultesService.removeProgram(choirId, culteId);
  }

  @Post(':culteId/rubrics/:rubricId/items')
  @RequireChoirPermissions(ChoirPermission.CULTE_PROGRAM_WRITE)
  @ResponseMessage('Chant/répertoire ajouté à la rubrique du culte.')
  @ApiOperation({
    summary:
      "Organiser les chants et répertoires dans une rubrique (Chef d'orchestre)",
  })
  async addItem(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('culteId', SafeUuidPipe) culteId: string,
    @Param('rubricId', SafeUuidPipe) rubricId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AddCulteProgramItemDto,
  ) {
    return this.cultesService.addItemToRubric(
      choirId,
      culteId,
      rubricId,
      user.userId,
      dto,
    );
  }

  @Delete(':culteId/items/:itemId')
  @RequireChoirPermissions(ChoirPermission.CULTE_PROGRAM_WRITE)
  @ResponseMessage('Élément retiré du programme de culte.')
  @ApiOperation({ summary: 'Retirer un élément du programme de culte' })
  async removeItem(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('culteId', SafeUuidPipe) culteId: string,
    @Param('itemId', SafeUuidPipe) itemId: string,
  ) {
    return this.cultesService.removeItem(choirId, culteId, itemId);
  }
}
