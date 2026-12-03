import { Inject, Injectable, Logger } from '@nestjs/common';
import { PUSH_SENDER, type PushSender, topicFor } from '../push/push-sender.js';
import { PUBLISH_STORE, type PublishStore } from './publish-store.js';

export interface PublishSummary {
  published: string[];
  /** Episodes that are live but whose notification could not be sent. */
  pushFailed: string[];
}

@Injectable()
export class PublishService {
  private readonly logger = new Logger(PublishService.name);

  constructor(
    @Inject(PUBLISH_STORE) private readonly store: PublishStore,
    @Inject(PUSH_SENDER) private readonly push: PushSender,
  ) {}

  /**
   * Releases every episode that is due. An episode is marked published before the notification goes out,
   * so a failed push never hides the episode and a second run never notifies twice.
   */
  async publishDue(now: Date): Promise<PublishSummary> {
    const summary: PublishSummary = { published: [], pushFailed: [] };
    for (const episode of await this.store.listDue(now)) {
      await this.store.markPublished(episode.id);
      summary.published.push(episode.id);
      try {
        await this.push.sendToTopic(topicFor(episode.podcastSlug), {
          title: episode.title,
          body: `${episode.podcastName}, episode ${episode.number}`,
          data: { episodeId: episode.id, podcast: episode.podcastSlug, month: episode.episodeDate.slice(0, 7) },
        });
      } catch (error) {
        this.logger.error(`notification for episode ${episode.id} failed: ${error instanceof Error ? error.message : String(error)}`);
        summary.pushFailed.push(episode.id);
      }
    }
    return summary;
  }
}
