import { HttpException, HttpStatus } from '@nestjs/common';
import { ErrorCodeType } from '../constants/error-codes';

export class AppException extends HttpException {
  public readonly errorCode: ErrorCodeType;

  constructor(
    message: string,
    statusCode: HttpStatus,
    errorCode: ErrorCodeType,
  ) {
    super({ message, errorCode }, statusCode);
    this.errorCode = errorCode;
  }
}
