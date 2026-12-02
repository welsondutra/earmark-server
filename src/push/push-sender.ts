export interface PushMessage {
  title: string;
  body: string;
  /** Extra values the app reads when the notification is opened. */
  data: Record<string, string>;
}

export interface PushSender {
  sendToTopic(topic: string, message: PushMessage): Promise<void>;
}

export const PUSH_SENDER = Symbol('PUSH_SENDER');

/** One topic per show, so each can be muted on its own. FCM allows letters, digits and - _ . ~ % only. */
export function topicFor(podcastSlug: string): string {
  if (!/^[a-z][a-z0-9-]{0,39}$/.test(podcastSlug)) throw new Error(`invalid podcast slug: ${podcastSlug}`);
  return `podcast_${podcastSlug.replace(/-/g, '_')}`;
}
