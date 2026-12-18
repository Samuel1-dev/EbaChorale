import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Response } from 'express';
import { ErrorCode, PublicErrorMessages } from '../../common/constants/error-codes';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { AppException } from '../../common/exceptions/app.exception';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { RequestWithId } from '../../common/middleware/request-id.middleware';
import { SafeUuidPipe } from '../../common/pipes/safe-uuid.pipe';
import { AuthService } from './auth.service';
import {
  ForgotPasswordDto,
  LoginDto,
  RefreshTokenDto,
  RegisterDto,
  ResendOtpDto,
  ResetPasswordDto,
  VerifyEmailDto,
  VerifyResetTokenDto,
} from './dto/auth.dto';
import {
  ACCESS_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  WebAuthCookieService,
} from './services/web-auth-cookie.service';

type RequestWithCookies = RequestWithId & {
  cookies?: Record<string, string | undefined>;
};

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly webAuthCookieService: WebAuthCookieService,
  ) {}

  @Public()
  @Get('csrf')
  @ResponseMessage('Jeton CSRF initialisé.')
  @ApiOperation({
    summary: 'Initialiser le cookie CSRF pour les clients Web',
  })
  getCsrfToken(
    @Req() req: RequestWithCookies,
    @Res({ passthrough: true }) res: Response,
  ) {
    const csrfToken = this.webAuthCookieService.issueCsrfCookie(
      res,
      req.cookies?.[CSRF_COOKIE_NAME],
    );
    return { csrfToken };
  }

  @Public()
  @Post('register')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ResponseMessage(
    'Inscription enregistrée. Veuillez vérifier votre adresse e-mail avec le code envoyé.',
  )
  @ApiOperation({ summary: 'Créer un compte utilisateur global' })
  @ApiResponse({ status: 201, description: 'Compte créé en attente de vérification.' })
  async register(@Body() dto: RegisterDto, @Req() req: RequestWithId) {
    return this.authService.register(dto, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
  }

  @Public()
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ResponseMessage('Adresse e-mail vérifiée avec succès.')
  @ApiOperation({ summary: "Valider le code OTP de vérification d'e-mail" })
  async verifyEmail(@Body() dto: VerifyEmailDto, @Req() req: RequestWithId) {
    return this.authService.verifyEmail(dto, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
  }

  @Public()
  @Post('resend-otp')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ResponseMessage(
    "Si un compte éligible existe, un nouveau code de vérification a été envoyé.",
  )
  @ApiOperation({ summary: "Renvoyer un code OTP de vérification d'e-mail" })
  async resendOtp(@Body() dto: ResendOtpDto) {
    return this.authService.resendOtp(dto);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ResponseMessage('Connexion réussie.')
  @ApiOperation({ summary: 'Authentification avec e-mail et mot de passe' })
  async login(@Body() dto: LoginDto, @Req() req: RequestWithId) {
    return this.authService.login(dto, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ResponseMessage('Tokens renouvelés avec succès.')
  @ApiOperation({
    summary: 'Renouveler Access Token et Refresh Token avec rotation',
  })
  async refresh(
    @Body() dto: RefreshTokenDto,
    @Req() req: RequestWithCookies,
    @Res({ passthrough: true }) res: Response,
  ) {
    const isCookieMode =
      req.headers['x-auth-mode'] === 'cookie' ||
      Boolean(req.cookies?.[REFRESH_COOKIE_NAME]);
    const refreshToken = dto.refreshToken || req.cookies?.[REFRESH_COOKIE_NAME];

    if (!refreshToken) {
      if (isCookieMode) {
        this.webAuthCookieService.clearAuthCookies(res);
      }
      throw new AppException(
        PublicErrorMessages.SESSION_INVALID,
        HttpStatus.UNAUTHORIZED,
        ErrorCode.SESSION_INVALID,
      );
    }

    try {
      const tokens = await this.authService.refreshTokens(
        { refreshToken },
        {
          requestId: req.requestId,
          ipAddress: req.ip,
        },
      );

      if (isCookieMode) {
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
    } catch (error) {
      if (isCookieMode) {
        this.webAuthCookieService.clearAuthCookies(res);
      }
      throw error;
    }
  }

  @ApiBearerAuth('JWT-auth')
  @Get('sessions')
  @ResponseMessage('Sessions actives récupérées avec succès.')
  @ApiOperation({ summary: "Consulter les sessions actives de l'utilisateur" })
  async getSessions(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.getActiveSessions(user.userId, user.sessionId);
  }

  @ApiBearerAuth('JWT-auth')
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Déconnexion effectuée avec succès.')
  @ApiOperation({ summary: 'Révoquer la session courante' })
  async logout(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithCookies,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.logoutCurrentSession(
      user.userId,
      user.sessionId,
      {
        requestId: req.requestId,
        ipAddress: req.ip,
      },
    );

    if (
      req.headers['x-auth-mode'] === 'cookie' ||
      req.cookies?.[ACCESS_COOKIE_NAME] ||
      req.cookies?.[REFRESH_COOKIE_NAME]
    ) {
      this.webAuthCookieService.clearAuthCookies(res);
    }

    return result;
  }

  @ApiBearerAuth('JWT-auth')
  @Delete('sessions/:sessionId')
  @ResponseMessage('Session révoquée avec succès.')
  @ApiOperation({ summary: 'Révoquer une session spécifique' })
  async revokeSession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('sessionId', SafeUuidPipe) sessionId: string,
    @Req() req: RequestWithId,
  ) {
    return this.authService.revokeSpecificSession(user.userId, sessionId, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
  }

  @ApiBearerAuth('JWT-auth')
  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Toutes les sessions actives ont été déconnectées.')
  @ApiOperation({ summary: 'Déconnecter tous les appareils' })
  async logoutAll(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithCookies,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.logoutAllSessions(user.userId, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });

    if (
      req.headers['x-auth-mode'] === 'cookie' ||
      req.cookies?.[ACCESS_COOKIE_NAME] ||
      req.cookies?.[REFRESH_COOKIE_NAME]
    ) {
      this.webAuthCookieService.clearAuthCookies(res);
    }

    return result;
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ResponseMessage(
    'Si un compte correspond à cette adresse, les instructions de réinitialisation ont été envoyées.',
  )
  @ApiOperation({ summary: 'Demander une réinitialisation de mot de passe' })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @Public()
  @Post('reset-password/verify')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ResponseMessage('Jeton de réinitialisation valide.')
  @ApiOperation({ summary: 'Vérifier un jeton de réinitialisation' })
  async verifyResetToken(@Body() dto: VerifyResetTokenDto) {
    return this.authService.verifyResetToken(dto);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ResponseMessage(
    'Mot de passe réinitialisé avec succès. Veuillez vous reconnecter.',
  )
  @ApiOperation({
    summary: 'Définir un nouveau mot de passe et révoquer les sessions actives',
  })
  async resetPassword(
    @Body() dto: ResetPasswordDto,
    @Req() req: RequestWithId,
  ) {
    return this.authService.resetPassword(dto, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
  }
}
