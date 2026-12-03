import type { PushMessage, PushSender } from '../push/push-sender.js';
import type { DueEpisode, PublishStore } from './publish-store.js';
import { PublishService } from './publish.service.js';

class FakeStore implements PublishStore {
  published: string[] = [];
  constructor(private readonly due: DueEpisode[]) {}
  async listDue() {
    return this.due.filter((episode) => !this.published.includes(episode.id));
  }
  async markPublished(id: string) {
    this.published.push(id);
  }
}

const episode: DueEpisode = { id: 'e1', podcastSlug: 'tech', podcastName: 'Daily Diff', number: 4, title: 'A title', episodeDate: '2026-11-23' };

describe('PublishService', () => {
  it('publishes a due episode and notifies its topic', async () => {
    const store = new FakeStore([episode]);
    const sent: [string, PushMessage][] = [];
    const push: PushSender = { sendToTopic: async (topic, message) => void sent.push([topic, message]) };

    const summary = await new PublishService(store, push).publishDue(new Date());

    expect(summary).toEqual({ published: ['e1'], pushFailed: [] });
    expect(sent).toEqual([
      ['podcast_tech', { title: 'A title', body: 'Daily Diff, episode 4', data: { episodeId: 'e1', podcast: 'tech', month: '2026-11' } }],
    ]);
  });

  it('never notifies twice for the same episode', async () => {
    const store = new FakeStore([episode]);
    let calls = 0;
    const service = new PublishService(store, { sendToTopic: async () => void (calls += 1) });
    await service.publishDue(new Date());
    const second = await service.publishDue(new Date());
    expect(second.published).toEqual([]);
    expect(calls).toBe(1);
  });

  it('keeps the episode published when the notification fails', async () => {
    const store = new FakeStore([episode]);
    const push: PushSender = {
      sendToTopic: async () => {
        throw new Error('fcm unavailable');
      },
    };
    const summary = await new PublishService(store, push).publishDue(new Date());
    expect(summary).toEqual({ published: ['e1'], pushFailed: ['e1'] });
    expect(store.published).toEqual(['e1']);
  });

  it('does nothing when no episode is due', async () => {
    const summary = await new PublishService(new FakeStore([]), { sendToTopic: async () => undefined }).publishDue(new Date());
    expect(summary).toEqual({ published: [], pushFailed: [] });
  });
});
