import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { Prisma } from '@prisma/client';
import { Response } from 'express';
import { ErrorCode, PublicErrorMessages } from '../constants/error-codes';
import { AppException } from '../exceptions/app.exception';
import { ApiErrorResponse } from '../interfaces/api-response.interface';
import { RequestWithId } from '../middleware/request-id.middleware';
import { AppLoggerService } from '../utils/app-logger.service';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: AppLoggerService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<RequestWithId>();

    const requestId = request.requestId ?? 'unknown';
    const safePath = this.extractSafePath(request);

    const mapped = this.mapException(exception);

    const logDetails = {
      method: request.method,
      path: safePath,
      statusCode: mapped.statusCode,
      errorCode: mapped.errorCode,
      rawMessage:
        exception instanceof Error ? exception.message : String(exception),
    };

    if (mapped.statusCode >= 500) {
      this.logger.error(
        'Unhandled server exception',
        exception instanceof Error ? exception.stack : undefined,
        {
          requestId,
          module: 'GlobalExceptionFilter',
          exceptionType: this.getExceptionName(exception),
          details: logDetails,
        },
      );
    } else {
      this.logger.warn('Request rejected', {
        requestId,
        module: 'GlobalExceptionFilter',
        exceptionType: this.getExceptionName(exception),
        details: logDetails,
      });
    }

    const body: ApiErrorResponse = {
      success: false,
      statusCode: mapped.statusCode,
      message: mapped.publicMessage,
      errorCode: mapped.errorCode,
      timestamp: new Date().toISOString(),
      path: safePath,
    };

    response.status(mapped.statusCode).json(body);
  }

  private mapException(exception: unknown): {
    statusCode: number;
    publicMessage: string;
    errorCode: string;
  } {
    if (exception instanceof AppException) {
      const res = exception.getResponse() as {
        message: string;
        errorCode: string;
      };
      return {
        statusCode: exception.getStatus(),
        publicMessage: res.message,
        errorCode: res.errorCode,
      };
    }

    if (exception instanceof ThrottlerException) {
      return {
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        publicMessage: PublicErrorMessages.TOO_MANY_ATTEMPTS,
        errorCode: ErrorCode.TOO_MANY_REQUESTS,
      };
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        return {
          statusCode: HttpStatus.CONFLICT,
          publicMessage: PublicErrorMessages.CONFLICT,
          errorCode: ErrorCode.CONFLICT,
        };
      }
      if (exception.code === 'P2025') {
        return {
          statusCode: HttpStatus.NOT_FOUND,
          publicMessage: PublicErrorMessages.NOT_FOUND,
          errorCode: ErrorCode.RESOURCE_NOT_FOUND,
        };
      }
      if (exception.code === 'P2003') {
        return {
          statusCode: HttpStatus.BAD_REQUEST,
          publicMessage: PublicErrorMessages.INVALID_REQUEST_DATA,
          errorCode: ErrorCode.BAD_REQUEST,
        };
      }
      return {
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        publicMessage: PublicErrorMessages.INTERNAL_ERROR,
        errorCode: ErrorCode.INTERNAL_SERVER_ERROR,
      };
    }

    if (
      exception instanceof Prisma.PrismaClientValidationError ||
      exception instanceof Prisma.PrismaClientInitializationError ||
      exception instanceof Prisma.PrismaClientRustPanicError ||
      exception instanceof Prisma.PrismaClientUnknownRequestError
    ) {
      return {
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        publicMessage: PublicErrorMessages.INTERNAL_ERROR,
        errorCode: ErrorCode.INTERNAL_SERVER_ERROR,
      };
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      if (status === HttpStatus.BAD_REQUEST) {
        return {
          statusCode: HttpStatus.BAD_REQUEST,
          publicMessage: PublicErrorMessages.INVALID_REQUEST_DATA,
          errorCode: ErrorCode.VALIDATION_ERROR,
        };
      }
      if (status === HttpStatus.UNAUTHORIZED) {
        return {
          statusCode: HttpStatus.UNAUTHORIZED,
          publicMessage: PublicErrorMessages.SESSION_INVALID,
          errorCode: ErrorCode.SESSION_INVALID,
        };
      }
      if (status === HttpStatus.FORBIDDEN) {
        return {
          statusCode: HttpStatus.FORBIDDEN,
          publicMessage: PublicErrorMessages.FORBIDDEN,
          errorCode: ErrorCode.FORBIDDEN,
        };
      }
      if (status === HttpStatus.NOT_FOUND) {
        return {
          statusCode: HttpStatus.NOT_FOUND,
          publicMessage: PublicErrorMessages.NOT_FOUND,
          errorCode: ErrorCode.RESOURCE_NOT_FOUND,
        };
      }
      if (status === HttpStatus.CONFLICT) {
        return {
          statusCode: HttpStatus.CONFLICT,
          publicMessage: PublicErrorMessages.CONFLICT,
          errorCode: ErrorCode.CONFLICT,
        };
      }
      if (status === HttpStatus.TOO_MANY_REQUESTS) {
        return {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          publicMessage: PublicErrorMessages.TOO_MANY_ATTEMPTS,
          errorCode: ErrorCode.TOO_MANY_REQUESTS,
        };
      }
      if (status >= 500) {
        return {
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
          publicMessage: PublicErrorMessages.INTERNAL_ERROR,
          errorCode: ErrorCode.INTERNAL_SERVER_ERROR,
        };
      }
      return {
        statusCode: status,
        publicMessage: PublicErrorMessages.INVALID_REQUEST_DATA,
        errorCode: ErrorCode.BAD_REQUEST,
      };
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      publicMessage: PublicErrorMessages.INTERNAL_ERROR,
      errorCode: ErrorCode.INTERNAL_SERVER_ERROR,
    };
  }

  private extractSafePath(request: RequestWithId): string {
    const rawUrl = request.originalUrl || request.url || '/';
    return rawUrl.split('?')[0];
  }

  private getExceptionName(exception: unknown): string {
    if (exception instanceof Error) {
      return exception.constructor.name;
    }
    return typeof exception;
  }
}
