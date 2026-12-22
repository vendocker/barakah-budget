import { BadRequestException } from '@nestjs/common';

/** A 400 shaped like ZodValidationPipe's, for checks that need the database. */
export function fieldError(field: string, message: string): BadRequestException {
  return new BadRequestException({
    statusCode: 400,
    message: 'Validation failed',
    errors: { [field]: [message] },
  });
}
