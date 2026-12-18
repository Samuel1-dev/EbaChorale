import { HttpStatus, Injectable, PipeTransform } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { ErrorCode, PublicErrorMessages } from '../constants/error-codes';
import { AppException } from '../exceptions/app.exception';

@Injectable()
export class SafeUuidPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!isUUID(value)) {
      throw new AppException(
        PublicErrorMessages.INVALID_REQUEST_DATA,
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_ERROR,
      );
    }
    return value;
  }
}
