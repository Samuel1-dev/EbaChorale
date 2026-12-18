import { ArgumentsHost, BadRequestException, HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ErrorCode, PublicErrorMessages } from '../constants/error-codes';
import { AppException } from '../exceptions/app.exception';
import { AppLoggerService } from '../utils/app-logger.service';
import { GlobalExceptionFilter } from './global-exception.filter';

describe('GlobalExceptionFilter', () => {
  let filter: GlobalExceptionFilter;
  let mockJson: jest.Mock;
  let mockStatus: jest.Mock;
  let mockHost: ArgumentsHost;

  beforeEach(() => {
    const logger = new AppLoggerService();
    jest.spyOn(logger, 'error').mockImplementation(() => undefined);
    jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
    filter = new GlobalExceptionFilter(logger);

    mockJson = jest.fn();
    mockStatus = jest.fn().mockReturnValue({ json: mockJson });

    mockHost = {
      switchToHttp: () => ({
        getResponse: () => ({ status: mockStatus }),
        getRequest: () => ({
          method: 'POST',
          originalUrl: '/api/v1/auth/reset-password?token=secret_123',
          requestId: 'req-1234',
        }),
      }),
    } as unknown as ArgumentsHost;
  });

  it('ne doit jamais exposer les erreurs Prisma ni les noms de tables/colonnes', () => {
    const prismaError = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed on the fields: (`email`) in table `users`',
      { code: 'P2002', clientVersion: '6.19.3' },
    );

    filter.catch(prismaError, mockHost);

    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    const payload = mockJson.mock.calls[0][0];
    expect(payload.success).toBe(false);
    expect(payload.errorCode).toBe(ErrorCode.CONFLICT);
    expect(payload.message).toBe(PublicErrorMessages.CONFLICT);
    expect(JSON.stringify(payload)).not.toContain('users');
    expect(JSON.stringify(payload)).not.toContain('P2002');
    expect(payload.path).toBe('/api/v1/auth/reset-password');
  });

  it('doit masquer toute erreur PrismaClientValidationError derrière une erreur interne générique', () => {
    const validationErr = new Prisma.PrismaClientValidationError(
      'Invalid `prisma.choirMembership.findUnique()` invocation',
      { clientVersion: '6.19.3' },
    );

    filter.catch(validationErr, mockHost);

    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    const payload = mockJson.mock.calls[0][0];
    expect(payload.message).toBe(PublicErrorMessages.INTERNAL_ERROR);
    expect(payload.errorCode).toBe(ErrorCode.INTERNAL_SERVER_ERROR);
    expect(JSON.stringify(payload)).not.toContain('choirMembership');
  });

  it('doit normaliser BadRequestException sans divulguer les détails internes', () => {
    filter.catch(
      new BadRequestException(['email must be an email', 'password too short']),
      mockHost,
    );

    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    const payload = mockJson.mock.calls[0][0];
    expect(payload.errorCode).toBe(ErrorCode.VALIDATION_ERROR);
    expect(payload.message).toBe(PublicErrorMessages.INVALID_REQUEST_DATA);
  });

  it('doit préserver le code fonctionnel ACCESS_TOKEN_EXPIRED sur AppException 401', () => {
    filter.catch(
      new AppException(
        PublicErrorMessages.ACCESS_TOKEN_EXPIRED,
        HttpStatus.UNAUTHORIZED,
        ErrorCode.ACCESS_TOKEN_EXPIRED,
      ),
      mockHost,
    );

    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.UNAUTHORIZED);
    const payload = mockJson.mock.calls[0][0];
    expect(payload.errorCode).toBe(ErrorCode.ACCESS_TOKEN_EXPIRED);
    expect(payload.message).toBe(PublicErrorMessages.ACCESS_TOKEN_EXPIRED);
  });
});
