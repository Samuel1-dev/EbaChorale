import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequireChoirPermissions } from '../../common/decorators/choir-permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { ChoirPermission } from '../../common/constants/permissions';
import { ChoirMembershipGuard } from '../../common/guards/choir-membership.guard';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { RequestWithId } from '../../common/middleware/request-id.middleware';
import { SafeUuidPipe } from '../../common/pipes/safe-uuid.pipe';
import { ChoralesService } from './chorales.service';
import { UpdateChoirDto, UpdateChoirPhotoDto } from './dto/chorales.dto';

@ApiTags('Chorales')
@ApiBearerAuth('JWT-auth')
@Controller('chorales')
export class ChoralesController {
  constructor(private readonly choralesService: ChoralesService) {}

  @Get()
  @ResponseMessage('Liste des chorales récupérée avec succès.')
  @ApiOperation({
    summary: "Lister les trois chorales et le statut d'adhésion de l'utilisateur",
  })
  async listChoirs(@CurrentUser() user: AuthenticatedUser) {
    return this.choralesService.listChoirsForUser(user.userId);
  }

  @Get(':choirId')
  @UseGuards(ChoirMembershipGuard)
  @RequireChoirPermissions(ChoirPermission.CHOIR_READ)
  @ResponseMessage('Détails de la chorale récupérés avec succès.')
  @ApiOperation({ summary: "Consulter les détails d'une chorale" })
  async getChoirDetails(@Param('choirId', SafeUuidPipe) choirId: string) {
    return this.choralesService.getChoirDetails(choirId);
  }

  @Patch(':choirId')
  @UseGuards(ChoirMembershipGuard)
  @RequireChoirPermissions(ChoirPermission.CHOIR_UPDATE)
  @ResponseMessage('Informations de la chorale mises à jour avec succès.')
  @ApiOperation({ summary: 'Mettre à jour la description ou les paramètres' })
  async updateChoir(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateChoirDto,
    @Req() req: RequestWithId,
  ) {
    return this.choralesService.updateChoir(choirId, user.userId, dto, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
  }

  @Patch(':choirId/photo')
  @UseGuards(ChoirMembershipGuard)
  @RequireChoirPermissions(ChoirPermission.CHOIR_PHOTO_UPDATE)
  @ResponseMessage('Photo de la chorale mise à jour avec succès.')
  @ApiOperation({
    summary: 'Modifier la photo de la chorale (Président ou Administrateur)',
  })
  async updateChoirPhoto(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateChoirPhotoDto,
    @Req() req: RequestWithId,
  ) {
    return this.choralesService.updateChoirPhoto(choirId, user.userId, dto, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
  }
}
