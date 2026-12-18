import { HttpStatus, INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { ChoirRole, MembershipStatus, SessionStatus, UserStatus } from '@prisma/client';
import * as cookieParser from 'cookie-parser';
import * as request from 'supertest';
import { ErrorCode, PublicErrorMessages } from '../src/common/constants/error-codes';
import { AppException } from '../src/common/exceptions/app.exception';
import { PrismaService } from '../src/database/prisma.service';

describe('EBA Chorale API HTTP Security & Isolation (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  let prismaMock: any;

  const jwtSecret = 'test-e2e-jwt-secret-at-least-32-characters-long';
  const hmacSecret = 'test-e2e-hmac-secret-at-least-32-characters-long';

  const choirAId = '11111111-1111-4111-8111-111111111111';
  const choirBId = '22222222-2222-4222-8222-222222222222';
  const userId = '33333333-3333-4333-8333-333333333333';
  const adminId = '44444444-4444-4444-8444-444444444444';
  const sessionId = '55555555-5555-4555-8555-555555555555';
  const adminSessionId = '66666666-6666-4666-8666-666666666666';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL =
      'postgresql://postgres:test@localhost:5432/EbaChorale?schema=public';
    process.env.JWT_ACCESS_SECRET = jwtSecret;
    process.env.TOKEN_HMAC_SECRET = hmacSecret;
    process.env.MAIL_ENABLED = 'false';
    process.env.STORAGE_DRIVER = 'local';
    process.env.FCM_ENABLED = 'false';

    const { AppModule } = await import('../src/app.module');

    prismaMock = {
      $connect: jest.fn().mockResolvedValue(undefined),
      $disconnect: jest.fn().mockResolvedValue(undefined),
      $transaction: jest.fn(async (arg: unknown) => {
        if (typeof arg === 'function') {
          return (arg as (tx: unknown) => Promise<unknown>)(prismaMock);
        }
        return Promise.all(arg as Promise<unknown>[]);
      }),
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn().mockResolvedValue(undefined),
        count: jest.fn().mockResolvedValue(2),
      },
      session: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn().mockResolvedValue(undefined),
        count: jest.fn().mockResolvedValue(1),
      },
      refreshTokenRecord: {
        create: jest.fn().mockResolvedValue(undefined),
      },
      choir: {
        findUnique: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
      choirMembership: {
        findUnique: jest.fn(),
      },
      choirRolePermission: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      song: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      auditLog: {
        create: jest.fn().mockResolvedValue(undefined),
      },
      emailOtpCode: {
        create: jest.fn(),
      },
      storedFile: {
        findUnique: jest.fn(),
      },
    };

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        exceptionFactory: () =>
          new AppException(
            PublicErrorMessages.INVALID_REQUEST_DATA,
            HttpStatus.BAD_REQUEST,
            ErrorCode.VALIDATION_ERROR,
          ),
      }),
    );

    await app.init();
    jwtService = new JwtService({});
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('normalise les erreurs de validation sans exposer de détails internes', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'bad-email',
        extraForbiddenField: 'hack',
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.errorCode).toBe(ErrorCode.VALIDATION_ERROR);
    expect(res.body.message).toBe(PublicErrorMessages.INVALID_REQUEST_DATA);
    expect(JSON.stringify(res.body)).not.toContain('extraForbiddenField');
  });

  it('distingue 401 ACCESS_TOKEN_EXPIRED pour un JWT expiré', async () => {
    const expiredJwt = await jwtService.signAsync(
      {
        sub: userId,
        sid: sessionId,
        email: 'user@test.local',
        isSuperAdmin: false,
        type: 'access',
      },
      { secret: jwtSecret, expiresIn: '-5s' },
    );

    const res = await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${expiredJwt}`)
      .expect(401);

    expect(res.body.success).toBe(false);
    expect(res.body.errorCode).toBe(ErrorCode.ACCESS_TOKEN_EXPIRED);
  });

  it('distingue 401 SESSION_INVALID si la session est révoquée côté serveur', async () => {
    const validJwt = await jwtService.signAsync(
      {
        sub: userId,
        sid: sessionId,
        email: 'user@test.local',
        isSuperAdmin: false,
        type: 'access',
      },
      { secret: jwtSecret, expiresIn: '15m' },
    );

    prismaMock.session.findUnique.mockResolvedValueOnce({
      id: sessionId,
      userId,
      status: SessionStatus.REVOKED,
      expiresAt: new Date(Date.now() + 60_000),
      lastActivityAt: new Date(),
      user: {
        id: userId,
        email: 'user@test.local',
        isSuperAdmin: false,
        isEmailVerified: true,
        status: UserStatus.ACTIVE,
      },
    });

    const res = await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${validJwt}`)
      .expect(401);

    expect(res.body.errorCode).toBe(ErrorCode.SESSION_INVALID);
    expect(res.body.message).toBe(PublicErrorMessages.PLEASE_RELOGIN);
  });

  it("bloque l'accès inter-chorales avec HTTP 403 (distinct de 401)", async () => {
    const validJwt = await jwtService.signAsync(
      {
        sub: userId,
        sid: sessionId,
        email: 'member@test.local',
        isSuperAdmin: false,
        type: 'access',
      },
      { secret: jwtSecret, expiresIn: '15m' },
    );

    prismaMock.session.findUnique.mockResolvedValue({
      id: sessionId,
      userId,
      status: SessionStatus.ACTIVE,
      expiresAt: new Date(Date.now() + 60_000),
      lastActivityAt: new Date(),
      user: {
        id: userId,
        email: 'member@test.local',
        isSuperAdmin: false,
        isEmailVerified: true,
        status: UserStatus.ACTIVE,
      },
    });

    // Membre actif de la chorale A mais pas de la chorale B
    prismaMock.choir.findUnique.mockResolvedValue({ id: choirBId, isActive: true });
    prismaMock.choirMembership.findUnique.mockResolvedValueOnce(null);

    const forbiddenRes = await request(app.getHttpServer())
      .get(`/api/v1/chorales/${choirBId}/songs`)
      .set('Authorization', `Bearer ${validJwt}`)
      .expect(403);

    expect(forbiddenRes.body.errorCode).toBe(
      ErrorCode.CHOIR_MEMBERSHIP_REQUIRED,
    );

    // Accès autorisé sur sa propre chorale A
    prismaMock.choir.findUnique.mockResolvedValue({ id: choirAId, isActive: true });
    prismaMock.choirMembership.findUnique.mockResolvedValueOnce({
      id: 'mem-a',
      userId,
      choirId: choirAId,
      role: ChoirRole.MEMBER,
      status: MembershipStatus.ACTIVE,
    });

    const okRes = await request(app.getHttpServer())
      .get(`/api/v1/chorales/${choirAId}/songs`)
      .set('Authorization', `Bearer ${validJwt}`)
      .expect(200);

    expect(okRes.body.success).toBe(true);
  });

  it("protège les routes /admin contre les utilisateurs non SuperAdmin (403)", async () => {
    const memberJwt = await jwtService.signAsync(
      {
        sub: userId,
        sid: sessionId,
        email: 'member@test.local',
        isSuperAdmin: false,
        type: 'access',
      },
      { secret: jwtSecret, expiresIn: '15m' },
    );

    prismaMock.session.findUnique.mockResolvedValueOnce({
      id: sessionId,
      userId,
      status: SessionStatus.ACTIVE,
      expiresAt: new Date(Date.now() + 60_000),
      lastActivityAt: new Date(),
      user: {
        id: userId,
        email: 'member@test.local',
        isSuperAdmin: false,
        isEmailVerified: true,
        status: UserStatus.ACTIVE,
      },
    });

    const denied = await request(app.getHttpServer())
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${memberJwt}`)
      .expect(403);

    expect(denied.body.errorCode).toBe(ErrorCode.SUPER_ADMIN_REQUIRED);

    const adminJwt = await jwtService.signAsync(
      {
        sub: adminId,
        sid: adminSessionId,
        email: 'admin@test.local',
        isSuperAdmin: true,
        type: 'access',
      },
      { secret: jwtSecret, expiresIn: '15m' },
    );

    prismaMock.session.findUnique.mockResolvedValueOnce({
      id: adminSessionId,
      userId: adminId,
      status: SessionStatus.ACTIVE,
      expiresAt: new Date(Date.now() + 60_000),
      lastActivityAt: new Date(),
      user: {
        id: adminId,
        email: 'admin@test.local',
        isSuperAdmin: true,
        isEmailVerified: true,
        status: UserStatus.ACTIVE,
      },
    });

    const allowed = await request(app.getHttpServer())
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${adminJwt}`)
      .expect(200);

    expect(allowed.body.success).toBe(true);
    expect(allowed.body.data.totalUsers).toBe(2);
  });

  it('génère la documentation OpenAPI / Swagger sans erreur', () => {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Chorale EBA API')
      .setVersion('1.0.0')
      .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'JWT-auth')
      .build();

    const doc = SwaggerModule.createDocument(app, swaggerConfig);
    expect(doc.paths).toBeDefined();
    expect(doc.paths['/api/v1/admin/auth/login']).toBeDefined();
    expect(Object.keys(doc.paths).length).toBeGreaterThan(30);
  });

  it("rejette un membre normal sur POST /api/v1/admin/auth/login (401)", async () => {
    const argon2 = await import('argon2');
    const passwordHash = await argon2.hash('MemberPass123!', {
      type: argon2.argon2id,
    });

    prismaMock.user.findUnique.mockResolvedValueOnce({
      id: userId,
      email: 'member@test.local',
      passwordHash,
      isEmailVerified: true,
      isSuperAdmin: false,
      status: UserStatus.ACTIVE,
      failedLoginAttempts: 0,
      lockedUntil: null,
    });

    const res = await request(app.getHttpServer())
      .post('/api/v1/admin/auth/login')
      .send({
        email: 'member@test.local',
        password: 'MemberPass123!',
      })
      .expect(401);

    expect(res.body.errorCode).toBe(ErrorCode.INVALID_CREDENTIALS);
  });

  it('gère le flux cookie HttpOnly + protection CSRF pour /admin/auth/login', async () => {
    const csrfRes = await request(app.getHttpServer())
      .get('/api/v1/auth/csrf')
      .expect(200);

    const csrfToken = csrfRes.body.data.csrfToken as string;
    const csrfCookies = csrfRes.headers['set-cookie'] as unknown as string[];
    expect(csrfToken).toBeTruthy();
    expect(csrfCookies.some((c) => c.startsWith('eba_csrf_token='))).toBe(true);

    const argon2 = await import('argon2');
    const passwordHash = await argon2.hash('AdminPass123!', {
      type: argon2.argon2id,
    });

    // Sans header X-XSRF-TOKEN en mode cookie -> 403 CSRF
    await request(app.getHttpServer())
      .post('/api/v1/admin/auth/login')
      .set('X-Auth-Mode', 'cookie')
      .set('Cookie', csrfCookies)
      .send({
        email: 'admin@test.local',
        password: 'AdminPass123!',
      })
      .expect(403);

    prismaMock.user.findUnique.mockResolvedValueOnce({
      id: adminId,
      firstName: 'Admin',
      lastName: 'Principal',
      email: 'admin@test.local',
      phone: '+0000',
      gender: 'OTHER',
      passwordHash,
      isEmailVerified: true,
      isSuperAdmin: true,
      status: UserStatus.ACTIVE,
      profilePhotoFileId: null,
      failedLoginAttempts: 0,
      lockedUntil: null,
    });
    prismaMock.session.create.mockResolvedValueOnce({
      id: adminSessionId,
      familyId: 'fam-admin',
      deviceType: 'WEB',
    });

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/admin/auth/login')
      .set('X-Auth-Mode', 'cookie')
      .set('Cookie', csrfCookies)
      .set('X-XSRF-TOKEN', csrfToken)
      .send({
        email: 'admin@test.local',
        password: 'AdminPass123!',
      })
      .expect(200);

    expect(loginRes.body.data.authMode).toBe('cookie');
    expect(loginRes.body.data.accessToken).toBeUndefined();
    expect(loginRes.body.data.refreshToken).toBeUndefined();

    const authCookies = loginRes.headers['set-cookie'] as unknown as string[];
    expect(
      authCookies.some(
        (c) => c.startsWith('eba_access_token=') && c.includes('HttpOnly'),
      ),
    ).toBe(true);
    expect(
      authCookies.some(
        (c) => c.startsWith('eba_refresh_token=') && c.includes('HttpOnly'),
      ),
    ).toBe(true);

    prismaMock.session.findUnique.mockResolvedValueOnce({
      id: adminSessionId,
      userId: adminId,
      status: SessionStatus.ACTIVE,
      expiresAt: new Date(Date.now() + 60_000),
      lastActivityAt: new Date(),
      user: {
        id: adminId,
        email: 'admin@test.local',
        isSuperAdmin: true,
        isEmailVerified: true,
        status: UserStatus.ACTIVE,
      },
    });

    const dashRes = await request(app.getHttpServer())
      .get('/api/v1/admin/dashboard')
      .set('Cookie', authCookies)
      .expect(200);

    expect(dashRes.body.success).toBe(true);
    expect(dashRes.body.data.totalUsers).toBe(2);
  });
});
