import { describe, expect, it } from 'vitest';
import {
  discoverWhisperAssetsFromUrls,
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
});
