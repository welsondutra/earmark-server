import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.validation.js';
import { DisabledPushSender, FirebasePushSender } from './firebase-push-sender.js';
import { PUSH_SENDER, type PushSender } from './push-sender.js';

@Global()
@Module({
  providers: [
    {
      provide: PUSH_SENDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>): PushSender => {
        const file = config.get('FIREBASE_SERVICE_ACCOUNT_FILE', { infer: true });
        return file ? FirebasePushSender.fromServiceAccountFile(file) : new DisabledPushSender();
      },
    },
  ],
  exports: [PUSH_SENDER],
})
export class PushModule {}
