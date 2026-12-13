import { describe, expect, it } from 'vitest';
import {
  discoverWhisperAssetsFromUrls,
  extractCardMetaFromStatusMax,
  extractWhisperMetaFromStatusMax,
  guessAudioContentType,
  isLikelyAudioBuffer,
} from '../src/dev/asset-collector';

describe('whisper voice asset discovery', () => {
  it('extracts, deduplicates, and naturally sorts S-card whisper audio tracks', () => {
    const urls = [
      'https://cdn.example/assets/sounds/voice/whisper/2040120190/10.m4a?v=abc',
      'assets/sounds/voice/whisper/2040120190/2.m4a',
      'sounds/voice/whisper/2040120190/1.m4a',
      'sounds/voice/whisper/2040120190/1.m4a?v=dup',
      'sounds/voice/whisper/2040080270/track_01.m4a',
      'sounds/voice/events/produce_events/301202701/1.m4a',
      'images/content/support_idols/card/2040120190.jpg',
    ];

    const res = discoverWhisperAssetsFromUrls(urls);
    expect(res.byCard.size).toBe(2);
    expect(res.totalTracks).toBe(4);
    expect(res.byCard.get('2040120190')?.map((t) => t.filename)).toEqual([
      '1.m4a',
      '2.m4a',
      '10.m4a',
    ]);
    expect(res.byCard.get('2040120190')?.[0].relPath).toBe(
      'sounds/voice/whisper/2040120190/1.m4a',
    );
    expect(res.byCard.get('2040080270')?.[0].filename).toBe('track_01.m4a');

    const filtered = discoverWhisperAssetsFromUrls(urls, '2040080270');
    expect(filtered.byCard.size).toBe(1);
    expect(filtered.totalTracks).toBe(1);
  });

  it('guesses audio MIME types and rejects HTML/JSON error payloads', () => {
    expect(guessAudioContentType('sounds/voice/whisper/2040120190/1.m4a')).toBe('audio/mp4');
    expect(guessAudioContentType('sounds/voice/whisper/2040120190/1.mp3')).toBe('audio/mpeg');

    const htmlBuf = new TextEncoder().encode('<!doctype html>' + ' '.repeat(600)).buffer;
    const jsonBuf = new TextEncoder().encode('{"error":"not found"}' + ' '.repeat(600)).buffer;
    const tinyBuf = new Uint8Array([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70]).buffer;
    const validM4a = new Uint8Array(1024);
    validM4a.set([0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70], 0);

    expect(isLikelyAudioBuffer(htmlBuf)).toBe(false);
    expect(isLikelyAudioBuffer(jsonBuf)).toBe(false);
    expect(isLikelyAudioBuffer(tinyBuf)).toBe(false);
    expect(isLikelyAudioBuffer(validM4a.buffer)).toBe(true);
  });

  it('extracts per-track voiceHash and Japanese titles from userSupportIdols/statusMax response', () => {
    const resp = {
      body: {
        supportIdol: {
          id: '2040240160',
          idolWhisperVoices: [
            {
              id: '204024016000',
              idolId: '2040240160',
              title: 'プロローグ',
              voiceHash: 'abc123def456',
            },
            {
              id: 204024016001,
              idolId: '2040240160',
              name: 'トラック1',
              voiceHash: '999888777666',
            },
          ],
        },
      },
    };
    const meta = extractWhisperMetaFromStatusMax(resp, '2040240160');
    expect(meta.size).toBe(2);
    expect(meta.get('204024016000.m4a')).toEqual({
      id: '204024016000',
      filename: '204024016000.m4a',
      voiceHash: 'abc123def456',
      title: 'プロローグ',
    });
    expect(meta.get('204024016001.m4a')).toEqual({
      id: '204024016001',
      filename: '204024016001.m4a',
      voiceHash: '999888777666',
      title: 'トラック1',
    });
  });

  it('extracts cardHash, official card name, and story events from P/S statusMax responses', () => {
    const pMeta = extractCardMetaFromStatusMax(
      {
        body: {
          idol: {
            id: '1040010290',
            name: '【テスト】櫻木真乃',
            hash: 'a1b2c3d4e5f6',
            produceIdolEvents: [{ id: '200102901', title: 'はじまり' }],
            produceAfterEvents: [{ id: '200102911', title: 'True End' }],
          },
        },
      },
      true,
      '1040010290',
    );
    expect(pMeta).toEqual({
      cardId: '1040010290',
      isProduce: true,
      cardHash: 'a1b2c3d4e5f6',
      cardName: '【テスト】櫻木真乃',
      events: [
        { eventId: '200102901', title: 'はじまり' },
        { eventId: '200102911', title: 'True End' },
      ],
    });

    const sMeta = extractCardMetaFromStatusMax(
      {
        body: {
          supportIdol: {
            id: '2040120190',
            name: '【歩幅をそろえて】杜野 凛世',
            hash: 'ff00ee11',
            produceSupportIdolEvents: [{ id: '301201901', title: '一歩' }],
          },
        },
      },
      false,
      '2040120190',
    );
    expect(sMeta?.cardHash).toBe('ff00ee11');
    expect(sMeta?.events).toHaveLength(1);
  });
});
