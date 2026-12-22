import { InternalServerErrorException } from '@nestjs/common';

/** Database minor units (bigint) to a JSON number; refuses to lose precision. */
export function toMinorNumber(value: bigint): number {
  const n = Number(value);
  if (!Number.isSafeInteger(n)) {
    throw new InternalServerErrorException('Amount exceeds the safe integer range');
  }
  return n;
}
