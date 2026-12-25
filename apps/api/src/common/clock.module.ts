import { Module } from '@nestjs/common';
import { Clock } from './clock.js';

/** One clock for the whole app, so that a test sets the time everywhere at once. */
@Module({ providers: [Clock], exports: [Clock] })
export class ClockModule {}
