import { readFileSync } from 'node:fs';
import { type App, cert, initializeApp } from 'firebase-admin/app';
import { type Messaging, getMessaging } from 'firebase-admin/messaging';
import type { PushMessage, PushSender } from './push-sender.js';

export class FirebasePushSender implements PushSender {
  constructor(private readonly messaging: Pick<Messaging, 'send'>) {}

  /** Reads the service account from disk. The key is never logged or copied anywhere else. */
  static fromServiceAccountFile(path: string): FirebasePushSender {
    const app: App = initializeApp({ credential: cert(JSON.parse(readFileSync(path, 'utf8'))) }, 'earmark-push');
    return new FirebasePushSender(getMessaging(app));
  }

  async sendToTopic(topic: string, message: PushMessage): Promise<void> {
    await this.messaging.send({
      topic,
      notification: { title: message.title, body: message.body },
      data: message.data,
      android: { priority: 'high', notification: { channelId: 'new-episodes' } },
    });
  }
}

/** Used when no Firebase key is configured: the release still happens, only the notification is skipped. */
export class DisabledPushSender implements PushSender {
  async sendToTopic(): Promise<void> {
    // Nothing to do on purpose.
  }
}
