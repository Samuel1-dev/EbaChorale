import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { MailService } from './services/mail.service';
import { WebAuthCookieService } from './services/web-auth-cookie.service';

@Module({
  imports: [JwtModule.register({})],
  controllers: [AuthController],
  providers: [AuthService, MailService, WebAuthCookieService, JwtAuthGuard],
  exports: [AuthService, WebAuthCookieService, JwtAuthGuard, JwtModule],
})
export class AuthModule {}
