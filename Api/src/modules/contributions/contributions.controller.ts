import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ErrorCode, PublicErrorMessages } from '../../common/constants/error-codes';
import { ChoirPermission } from '../../common/constants/permissions';
import { RequireChoirPermissions } from '../../common/decorators/choir-permissions.decorator';
import {
  CurrentChoirContext,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { AppException } from '../../common/exceptions/app.exception';
import { ChoirMembershipGuard } from '../../common/guards/choir-membership.guard';
import {
  AuthenticatedUser,
  ChoirContext,
} from '../../common/interfaces/authenticated-user.interface';
import { RequestWithId } from '../../common/middleware/request-id.middleware';
import { SafeUuidPipe } from '../../common/pipes/safe-uuid.pipe';
import { ContributionsService } from './contributions.service';
import {
  CreateContributionCampaignDto,
  RecordPaymentDto,
  UpdateContributionCampaignDto,
} from './dto/contributions.dto';

@ApiTags('Contributions')
@ApiBearerAuth('JWT-auth')
@UseGuards(ChoirMembershipGuard)
@Controller('chorales/:choirId/contributions')
export class ContributionsController {
  constructor(private readonly contributionsService: ContributionsService) {}

  @Get('me')
  @RequireChoirPermissions(ChoirPermission.CONTRIBUTION_READ)
  @ResponseMessage('Historique personnel de cotisations récupéré avec succès.')
  @ApiOperation({ summary: 'Consulter mes paiements de cotisations' })
  async getMyContributions(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @CurrentChoirContext() choirContext: ChoirContext,
    @Query() query: PaginationQueryDto,
  ) {
    if (!choirContext.membership) {
      throw new AppException(
        PublicErrorMessages.FORBIDDEN,
        HttpStatus.FORBIDDEN,
        ErrorCode.CHOIR_MEMBERSHIP_REQUIRED,
      );
    }
    return this.contributionsService.getMyContributions(
      choirId,
      choirContext.membership.id,
      query,
    );
  }

  @Get()
  @RequireChoirPermissions(ChoirPermission.CONTRIBUTION_READ)
  @ResponseMessage('Cotisations récupérées avec succès.')
  @ApiOperation({ summary: 'Lister les campagnes de cotisation de la chorale' })
  async listCampaigns(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.contributionsService.listCampaigns(choirId, query);
  }

  @Post()
  @RequireChoirPermissions(ChoirPermission.CONTRIBUTION_MANAGE)
  @ResponseMessage('Cotisation créée avec succès.')
  @ApiOperation({ summary: 'Créer une campagne de cotisation' })
  async createCampaign(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateContributionCampaignDto,
  ) {
    return this.contributionsService.createCampaign(choirId, user.userId, dto);
  }

  @Patch(':campaignId')
  @RequireChoirPermissions(ChoirPermission.CONTRIBUTION_MANAGE)
  @ResponseMessage('Cotisation mise à jour avec succès.')
  @ApiOperation({ summary: 'Modifier ou clôturer une cotisation' })
  async updateCampaign(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('campaignId', SafeUuidPipe) campaignId: string,
    @Body() dto: UpdateContributionCampaignDto,
  ) {
    return this.contributionsService.updateCampaign(choirId, campaignId, dto);
  }

  @Get(':campaignId/summary')
  @RequireChoirPermissions(ChoirPermission.STATS_FINANCE_READ)
  @ResponseMessage('Bilan de cotisation récupéré avec succès.')
  @ApiOperation({
    summary: 'Consulter le détail financier et les paiements d’une cotisation',
  })
  async getSummary(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('campaignId', SafeUuidPipe) campaignId: string,
  ) {
    return this.contributionsService.getCampaignSummary(choirId, campaignId);
  }

  @Post(':campaignId/payments')
  @RequireChoirPermissions(ChoirPermission.PAYMENT_RECORD)
  @ResponseMessage('Paiement enregistré avec succès.')
  @ApiOperation({ summary: 'Enregistrer un paiement de cotisation (Trésorier)' })
  async recordPayment(
    @Param('choirId', SafeUuidPipe) choirId: string,
    @Param('campaignId', SafeUuidPipe) campaignId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RecordPaymentDto,
    @Req() req: RequestWithId,
  ) {
    return this.contributionsService.recordPayment(
      choirId,
      campaignId,
      user.userId,
      dto,
      { requestId: req.requestId, ipAddress: req.ip },
    );
  }
}
