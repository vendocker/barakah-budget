import { BadRequestException, type PipeTransform } from '@nestjs/common';
import { z } from 'zod';

/** Validates and parses a request value with a Zod schema; 400 with per-field messages otherwise. */
export class ZodValidationPipe<T extends z.ZodType> implements PipeTransform<unknown, z.output<T>> {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.output<T> {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;
    // Messages only: input values (passwords!) are never echoed back.
    const { fieldErrors, formErrors } = z.flattenError(result.error);
    throw new BadRequestException({
      statusCode: 400,
      code: 'validation_failed',
      message: 'Validation failed',
      errors: formErrors.length ? { ...fieldErrors, _: formErrors } : fieldErrors,
    });
  }
}
