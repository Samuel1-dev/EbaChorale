import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Response } from 'express';
import { Public } from '../../common/decorators/public.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { RequestWithId } from '../../common/middleware/request-id.middleware';
import { AuthService } from '../auth/auth.service';
import { LoginDto } from '../auth/dto/auth.dto';
import { WebAuthCookieService } from '../auth/services/web-auth-cookie.service';

@ApiTags('Admin (Back-office)')
@Controller('admin/auth')
export class AdminAuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly webAuthCookieService: WebAuthCookieService,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ResponseMessage('Connexion administrateur réussie.')
  @ApiOperation({
    summary:
      "Authentification dédiée à l'administrateur général (back-office Angular)",
  })
  async adminLogin(
    @Body() dto: LoginDto,
    @Req() req: RequestWithId,
    @Res({ passthrough: true }) res: Response,
  ) {
    const tokens = await this.authService.adminLogin(dto, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });

    if (req.headers['x-auth-mode'] === 'cookie') {
      const csrfToken = this.webAuthCookieService.setAuthCookies(
        res,
        tokens.accessToken,
        tokens.refreshToken,
      );
      return {
        expiresIn: tokens.expiresIn,
        sessionId: tokens.sessionId,
        user: tokens.user,
        authMode: 'cookie',
        csrfToken,
      };
    }

    return tokens;
  }
}
