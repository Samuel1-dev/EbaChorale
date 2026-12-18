import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { SafeUuidPipe } from '../../common/pipes/safe-uuid.pipe';
import {
  RegisterDeviceTokenDto,
  UnregisterDeviceTokenDto,
  UpdateNotificationPreferencesDto,
} from './dto/notifications.dto';
import { NotificationsService } from './notifications.service';

@ApiTags('Notifications')
@ApiBearerAuth('JWT-auth')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Post('device-tokens')
  @ResponseMessage('Appareil enregistré pour les notifications push.')
  @ApiOperation({ summary: 'Enregistrer un token FCM' })
  async registerDeviceToken(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RegisterDeviceTokenDto,
  ) {
    return this.notificationsService.registerDeviceToken(
      user.userId,
      user.sessionId,
      dto,
    );
  }

  @Delete('device-tokens')
  @ResponseMessage('Token FCM désactivé.')
  @ApiOperation({ summary: 'Désactiver un token FCM' })
  async unregisterDeviceToken(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UnregisterDeviceTokenDto,
  ) {
    return this.notificationsService.unregisterDeviceToken(user.userId, dto);
  }

  @Get('preferences')
  @ResponseMessage('Préférences de notification récupérées avec succès.')
  @ApiOperation({ summary: 'Consulter mes préférences de notifications' })
  async getPreferences(@CurrentUser() user: AuthenticatedUser) {
    return this.notificationsService.getPreferences(user.userId);
  }

  @Put('preferences')
  @ResponseMessage('Préférences de notification mises à jour.')
  @ApiOperation({
    summary: 'Configurer les préférences de notifications (globales ou par chorale)',
  })
  async upsertPreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateNotificationPreferencesDto,
  ) {
    return this.notificationsService.upsertPreferences(user.userId, dto);
  }

  @Get()
  @ResponseMessage('Notifications récupérées avec succès.')
  @ApiOperation({ summary: 'Lister mes notifications internes' })
  async listMyNotifications(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PaginationQueryDto,
  ) {
    return this.notificationsService.listMyNotifications(user.userId, query);
  }

  @Patch('read-all')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Toutes les notifications ont été marquées comme lues.')
  @ApiOperation({ summary: 'Marquer toutes les notifications comme lues' })
  async markAllRead(@CurrentUser() user: AuthenticatedUser) {
    return this.notificationsService.markAllAsRead(user.userId);
  }

  @Patch(':notificationId/read')
  @ResponseMessage('Notification marquée comme lue.')
  @ApiOperation({ summary: 'Marquer une notification comme lue' })
  async markRead(
    @CurrentUser() user: AuthenticatedUser,
    @Param('notificationId', SafeUuidPipe) notificationId: string,
  ) {
    return this.notificationsService.markAsRead(user.userId, notificationId);
  }
}
