import { describe, expect, it } from 'vitest';
import { discoverStaticVoiceJsonsFromUrls } from '../src/dev/asset-collector';

describe('static voice JSON discovery', () => {
  it('keeps voice/comment JSONs, dedupes, and skips story/communication files', () => {
    const out = discoverStaticVoiceJsonsFromUrls([
      'https://cdn/assets/sounds/json/prelude_mypage_voices/002/mypage_comments.json?v=1',
      'assets/sounds/json/prelude_mypage_voices/002/mypage_comments.json',
      'assets/json/mypage_conversations.json',
      'assets/json/produce_events/200102201.json',
      'assets/json/game_event_communications/400110001.json',
      'assets/sounds/voice/whisper/2040120190/1.m4a',
      42,
    ]);
    expect(out).toEqual([
      'json/mypage_conversations.json',
      'sounds/json/prelude_mypage_voices/002/mypage_comments.json',
    ]);
  });
});
