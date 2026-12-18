import { HttpStatus, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as cookieParser from 'cookie-parser';
import { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { ErrorCode, PublicErrorMessages } from './common/constants/error-codes';
import { AppException } from './common/exceptions/app.exception';
import { AppLoggerService } from './common/utils/app-logger.service';

async function bootstrap(): Promise<void> {
  const logger = new AppLoggerService();
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger,
  });

  const configService = app.get(ConfigService);
  const port = configService.get<number>('app.port') ?? 3000;
  const apiPrefix = configService.get<string>('app.apiPrefix') ?? 'api/v1';
  const appName = configService.get<string>('app.name') ?? 'Chorale EBA API';
  const frontendOrigins =
    configService.get<string[]>('app.frontendOrigins') ?? [];
  const forceHttps = configService.get<boolean>('app.forceHttps') ?? false;
  const trustProxy = configService.get<boolean>('app.trustProxy') ?? false;
  const isProduction = configService.get<boolean>('app.isProduction') ?? false;

  if (trustProxy) {
    app.set('trust proxy', 1);
  }

  if (forceHttps || isProduction) {
    app.use((req: Request, res: Response, next: NextFunction) => {
      const forwardedProto = req.headers['x-forwarded-proto'];
      const isHttps =
        req.secure ||
        forwardedProto === 'https' ||
        (Array.isArray(forwardedProto) && forwardedProto.includes('https'));

      if (!isHttps && isProduction) {
        return res.status(426).json({
          success: false,
          statusCode: 426,
          message: PublicErrorMessages.INVALID_REQUEST_DATA,
          errorCode: ErrorCode.BAD_REQUEST,
          timestamp: new Date().toISOString(),
          path: req.originalUrl.split('?')[0],
        });
      }
      return next();
    });
  }

  app.use(cookieParser());

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  const allowedOrigins = new Set(frontendOrigins);
  if (!isProduction) {
    allowedOrigins.add(`http://localhost:${port}`);
    allowedOrigins.add(`http://127.0.0.1:${port}`);
  }

  app.enableCors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
      } else {
        callback(
          new AppException(
            PublicErrorMessages.FORBIDDEN,
            HttpStatus.FORBIDDEN,
            ErrorCode.FORBIDDEN,
          ),
          false,
        );
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Request-Id',
      'X-XSRF-TOKEN',
      'X-Auth-Mode',
      'Accept',
    ],
  });

  app.setGlobalPrefix(apiPrefix);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
      exceptionFactory: () =>
        new AppException(
          PublicErrorMessages.INVALID_REQUEST_DATA,
          HttpStatus.BAD_REQUEST,
          ErrorCode.VALIDATION_ERROR,
        ),
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle(appName)
    .setDescription(
      "API REST multi-chorales de Chorale EBA (Fils d'asaph, Adonaï, Moderne)",
    )
    .setVersion('1.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Access Token JWT (durée de vie 15 minutes)',
      },
      'JWT-auth',
    )
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup(`${apiPrefix}/docs`, app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  });

  await app.listen(port);
  logger.log(`Server started on port ${port} with prefix /${apiPrefix}`, {
    module: 'Bootstrap',
  });
}

void bootstrap();
