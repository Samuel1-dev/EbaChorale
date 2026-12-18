import { Injectable, LoggerService } from '@nestjs/common';
import { sanitizeForLog } from '../utils/crypto.util';

export interface StructuredLogContext {
  requestId?: string;
  module?: string;
  exceptionType?: string;
  details?: Record<string, unknown>;
}

@Injectable()
export class AppLoggerService implements LoggerService {
  log(message: string, context?: string | StructuredLogContext): void {
    this.write('INFO', message, context);
  }

  error(
    message: string,
    trace?: string,
    context?: string | StructuredLogContext,
  ): void {
    this.write('ERROR', message, context, trace);
  }

  warn(message: string, context?: string | StructuredLogContext): void {
    this.write('WARN', message, context);
  }

  debug(message: string, context?: string | StructuredLogContext): void {
    if (process.env.NODE_ENV !== 'production') {
      this.write('DEBUG', message, context);
    }
  }

  verbose(message: string, context?: string | StructuredLogContext): void {
    if (process.env.NODE_ENV !== 'production') {
      this.write('VERBOSE', message, context);
    }
  }

  private write(
    level: string,
    message: string,
    context?: string | StructuredLogContext,
    trace?: string,
  ): void {
    const payload: Record<string, unknown> = {
      timestamp: new Date().toISOString(),
      level,
      message,
    };

    if (typeof context === 'string') {
      payload.module = context;
    } else if (context) {
      if (context.requestId) payload.requestId = context.requestId;
      if (context.module) payload.module = context.module;
      if (context.exceptionType) payload.exceptionType = context.exceptionType;
      if (context.details) payload.details = sanitizeForLog(context.details);
    }

    if (trace && process.env.NODE_ENV !== 'test') {
      payload.trace = trace;
    }

    const line = JSON.stringify(payload);
    if (level === 'ERROR') {
      process.stderr.write(`${line}\n`);
    } else {
      process.stdout.write(`${line}\n`);
    }
  }
}
