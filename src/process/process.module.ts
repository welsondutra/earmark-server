import { Module } from '@nestjs/common';
import { encodeOpus } from '../audio/opus-encoder.js';
import { AUDIO_ENCODER, CLOCK, ProcessService } from './process.service.js';
import { PROCESSING_STORE } from './processing-store.js';
import { TypeOrmProcessingStore } from './typeorm-processing-store.js';

@Module({
  providers: [
    ProcessService,
    { provide: PROCESSING_STORE, useClass: TypeOrmProcessingStore },
    { provide: AUDIO_ENCODER, useValue: (input: string, output: string) => encodeOpus(input, output) },
    { provide: CLOCK, useValue: () => new Date() },
  ],
  exports: [ProcessService],
})
export class ProcessModule {}
