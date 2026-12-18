import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { CommonModule } from './common/common.module';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';
import { CsrfGuard } from './common/guards/csrf.guard';
import { SuperAdminGuard } from './common/guards/super-admin.guard';
import { ResponseTransformInterceptor } from './common/interceptors/response-transform.interceptor';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware';
import { configuration } from './config/configuration';
import { envValidationSchema } from './config/env.validation';
import { PrismaModule } from './database/prisma.module';
import { AdminModule } from './modules/admin/admin.module';
import { AnnouncementsModule } from './modules/announcements/announcements.module';
import { AttendanceModule } from './modules/attendance/attendance.module';
import { AuthModule } from './modules/auth/auth.module';
import { JwtAuthGuard } from './modules/auth/guards/jwt-auth.guard';
import { ChoralesModule } from './modules/chorales/chorales.module';
import { ContributionsModule } from './modules/contributions/contributions.module';
import { CultesModule } from './modules/cultes/cultes.module';
import { EventsModule } from './modules/events/events.module';
import { FilesModule } from './modules/files/files.module';
import { MembersModule } from './modules/members/members.module';
import { MembershipsModule } from './modules/memberships/memberships.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { RehearsalsModule } from './modules/rehearsals/rehearsals.module';
import { RepertoiresModule } from './modules/repertoires/repertoires.module';
import { RolesModule } from './modules/roles/roles.module';
import { SongTemplatesModule } from './modules/song-templates/song-templates.module';
import { SongsModule } from './modules/songs/songs.module';
import { StatisticsModule } from './modules/statistics/statistics.module';
import { ThemesModule } from './modules/themes/themes.module';
import { TypesModule } from './modules/types/types.module';
import { UsersModule } from './modules/users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      ignoreEnvFile: process.env.NODE_ENV === 'test',
      load: [configuration],
      validate: (config: Record<string, unknown>) => {
        const { error, value } = envValidationSchema.validate(config, {
          abortEarly: false,
          allowUnknown: true,
        });
        if (error) {
          throw new Error(
            `Configuration validation error: ${error.details.map((d) => d.message).join(', ')}`,
          );
        }
        return value as Record<string, unknown>;
      },
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        throttlers: [
          {
            ttl:
              (configService.get<number>('throttle.ttlSeconds') ?? 60) * 1000,
            limit: configService.get<number>('throttle.limit') ?? 120,
          },
        ],
      }),
    }),
    PrismaModule,
    CommonModule,
    AuthModule,
    UsersModule,
    ChoralesModule,
    RolesModule,
    MembershipsModule,
    MembersModule,
    ThemesModule,
    TypesModule,
    SongTemplatesModule,
    SongsModule,
    RepertoiresModule,
    EventsModule,
    CultesModule,
    RehearsalsModule,
    AttendanceModule,
    ContributionsModule,
    AnnouncementsModule,
    FilesModule,
    NotificationsModule,
    StatisticsModule,
    AdminModule,
  ],
  providers: [
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: ResponseTransformInterceptor,
    },
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: CsrfGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: SuperAdminGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}
