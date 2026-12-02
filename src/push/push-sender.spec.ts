import { FirebasePushSender } from './firebase-push-sender.js';
import { topicFor } from './push-sender.js';

describe('topicFor', () => {
  it('builds an FCM safe topic per show', () => {
    expect(topicFor('tech')).toBe('podcast_tech');
    expect(topicFor('side-quest')).toBe('podcast_side_quest');
  });

  it('rejects slugs that are not safe', () => {
    expect(() => topicFor('Tech!')).toThrow('invalid podcast slug');
  });
});

describe('FirebasePushSender', () => {
  it('sends a high priority notification to the topic with the episode data', async () => {
    const sent: unknown[] = [];
    const sender = new FirebasePushSender({ send: async (message: unknown) => void sent.push(message) } as never);
    await sender.sendToTopic('podcast_tech', { title: 'A title', body: 'Daily Diff', data: { episodeId: 'e1' } });
    expect(sent[0]).toMatchObject({
      topic: 'podcast_tech',
      notification: { title: 'A title', body: 'Daily Diff' },
      data: { episodeId: 'e1' },
      android: { priority: 'high' },
    });
  });
});
