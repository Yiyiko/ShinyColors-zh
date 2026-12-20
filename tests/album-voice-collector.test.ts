import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ALBUM_PRELUDE_COMMENT_CHARACTER_IDS,
  buildAlbumVoicePlan,
  isLikelyMp4AudioBuffer,
  parseAlbumCharacterIdsInput,
  resolveAlbumVoiceRelPath,
  syncAlbumVoicesToGateway,
} from '../src/dev/asset-collector';

function makeFtypBuffer(size = 64): ArrayBuffer {
  const bytes = new Uint8Array(size);
  bytes[4] = 0x66; // f
  bytes[5] = 0x74; // t
  bytes[6] = 0x79; // y
  bytes[7] = 0x70; // p
  bytes[8] = 0x4d; // M
  bytes[9] = 0x34; // 4
  bytes[10] = 0x41; // A
  bytes[11] = 0x20;
  return bytes.buffer;
}

describe('album voice collector helpers', () => {
  it('validates MP4/M4A ftyp header and rejects gzip, HTML, JSON, and tiny buffers', () => {
    expect(isLikelyMp4AudioBuffer(makeFtypBuffer(64))).toBe(true);
    expect(isLikelyMp4AudioBuffer(makeFtypBuffer(8))).toBe(false);

    const gz = new Uint8Array(64);
    gz[0] = 0x1f;
    gz[1] = 0x8b;
    gz[4] = 0x66;
    gz[5] = 0x74;
    gz[6] = 0x79;
    gz[7] = 0x70;
    expect(isLikelyMp4AudioBuffer(gz.buffer)).toBe(false);

    const html = new TextEncoder().encode('<!doctype html><html>error</html>');
    expect(isLikelyMp4AudioBuffer(html.buffer)).toBe(false);

    const json = new TextEncoder().encode('{"ok":false,"error":"unauthorized"}');
    expect(isLikelyMp4AudioBuffer(json.buffer)).toBe(false);
  });

  it('parses character IDs input safely', () => {
    expect(parseAlbumCharacterIdsInput('')).toHaveLength(28);
    expect(parseAlbumCharacterIdsInput(' 1, 3 ，1 ')).toEqual([1, 3]);
    expect(parseAlbumCharacterIdsInput('0')).toBeNull();
    expect(parseAlbumCharacterIdsInput('29')).toBeNull();
    expect(parseAlbumCharacterIdsInput('abc')).toBeNull();
  });

  it('resolves all 3 getVoicePath branches including support_idols and letter fallback', () => {
    const merged = [
      { voice: 'mypage_idol_talking_01', idolId: '1040010140' },
      { voice: 'mypage_support_idol_talking_01', supportIdolId: '2040020170' },
      { voice: 'letter', supportIdolId: '2040010999' },
      { voice: 'gasha', idolId: '1040010010' },
      { voice: 'awake_step_1', idolId: '1040010020' },
      { voice: 'mypage_prelude_voice_001_01' },
    ];

    expect(resolveAlbumVoiceRelPath(merged[0], merged, 1)).toBe(
      'sounds/voice/idols/1040010140/mypage_idol_talking_01.m4a',
    );
    expect(resolveAlbumVoiceRelPath(merged[1], merged, 1)).toBe(
      'sounds/voice/support_idols/2040020170/mypage_support_idol_talking_01.m4a',
    );
    expect(resolveAlbumVoiceRelPath(merged[2], merged, 1)).toBe(
      'sounds/voice/support_idols/2040010999/letter.m4a',
    );
    expect(resolveAlbumVoiceRelPath(merged[3], merged, 1)).toBe(
      'sounds/voice/idols/1040010010/gasha.m4a',
    );
    expect(resolveAlbumVoiceRelPath(merged[4], merged, 1)).toBe(
      'sounds/voice/idols/1040010020/awake_step_1.m4a',
    );
    expect(resolveAlbumVoiceRelPath(merged[5], merged, 1)).toBe(
      'sounds/voice/characters/001/mypage_prelude_voice_001_01.m4a',
    );
    expect(resolveAlbumVoiceRelPath({ voice: '' }, merged, 1)).toBeNull();
  });

  it('merges prelude comments only for hardcoded character list and filters locked/placeholders', () => {
    expect(ALBUM_PRELUDE_COMMENT_CHARACTER_IDS.has(1)).toBe(true);
    expect(ALBUM_PRELUDE_COMMENT_CHARACTER_IDS.has(3)).toBe(false);

    const prelude = [
      { id: '204001022001', voice: 'mypage_prelude_voice_001_01', voiceName: 'プレコレ①' },
    ];

    const mano = buildAlbumVoicePlan(
      {
        id: 1,
        idolCostumes: [{ characterId: 1, isPrelude: true, isReleased: false }],
        voices: [
          { voiceId: 10, voice: 'home_01', isReleased: true },
          { voiceId: 11, voice: '', isReleased: true },
          {
            voiceId: 12,
            voice: 'mypage_support_idol_talking_01',
            supportIdolId: 2040020170,
            isReleased: false,
          },
          { voiceId: 13, voice: 'home_02', isReleased: false },
          { voiceId: 14, voice: 'home_02', isReleased: false }, // dup path
        ],
      },
      1,
      prelude,
      { lockedOnly: true },
    );

    expect(mano).not.toBeNull();
    expect(mano?.totalVoices).toBe(6);
    expect(mano?.audioCount).toBe(5);
    expect(mano?.lockedCount).toBe(4);
    expect(mano?.planned.map((p) => p.relPath)).toEqual([
      'sounds/voice/support_idols/2040020170/mypage_support_idol_talking_01.m4a',
      'sounds/voice/characters/001/home_02.m4a',
      'sounds/voice/characters/001/mypage_prelude_voice_001_01.m4a',
    ]);

    // Character 3 is NOT in hardcoded list: ignores prelude comments even if supplied
    const meguru = buildAlbumVoicePlan(
      { id: 3, idolCostumes: [], voices: [{ voiceId: 1, voice: 'm_01', isReleased: false }] },
      3,
      prelude,
      { lockedOnly: true },
    );
    expect(meguru?.totalVoices).toBe(1);
    expect(meguru?.planned.map((p) => p.relPath)).toEqual(['sounds/voice/characters/003/m_01.m4a']);
  });
});

describe('syncAlbumVoicesToGateway', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('uses read-only POST, skips missing ASSET_MAP entries and R2 hits, uploads valid ftyp audio', async () => {
    const calls: string[] = [];
    const uploaded: Array<{ url: string; ct: string; size: number }> = [];

    const gmMock = vi.fn(
      (req: {
        method: string;
        url: string;
        headers?: Record<string, string>;
        onload?: (res: { status: number; responseHeaders: string; responseText: string }) => void;
      }) => {
        if (req.method === 'HEAD' && req.url.includes('already_in_r2.m4a')) {
          req.onload?.({
            status: 200,
            responseHeaders: 'x-asset-source: r2-hit\r\n',
            responseText: '',
          });
        } else if (req.method === 'HEAD') {
          req.onload?.({ status: 404, responseHeaders: '', responseText: '' });
        } else if (req.method === 'PUT') {
          uploaded.push({
            url: req.url,
            ct: req.headers?.['Content-Type'] ?? '',
            size: 64,
          });
          req.onload?.({ status: 200, responseHeaders: '', responseText: '{"ok":true}' });
        } else {
          req.onload?.({ status: 404, responseHeaders: '', responseText: '' });
        }
        return { abort: () => {} };
      },
    );

    vi.stubGlobal('GM_xmlhttpRequest', gmMock);
    vi.stubGlobal('primEnv', { ASSET_ROOT: 'https://shinycolors.enza.fun/assets', ENABLE_CRYPTO: false });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        headers: new Headers({ 'Content-Type': 'video/mp4' }),
        arrayBuffer: async () => makeFtypBuffer(64),
      })),
    );

    const apiClient = {
      post: vi.fn(async (endpoint: string) => {
        calls.push(endpoint);
        return {
          body: {
            id: 3,
            idolCostumes: [],
            voices: [
              { voiceId: 1, voice: 'already_in_r2', isReleased: false },
              { voiceId: 2, voice: 'missing_in_map', isReleased: false },
              { voiceId: 3, voice: 'mypage_support_idol_talking_03', supportIdolId: 2040020170, isReleased: false },
            ],
          },
        };
      }),
    };

    const assetMap = {
      getUrls: () => [
        'https://shinycolors.enza.fun/assets/sounds/voice/characters/003/already_in_r2.m4a',
        'https://shinycolors.enza.fun/assets/sounds/voice/support_idols/2040020170/mypage_support_idol_talking_03.m4a',
      ],
      getQueryString: () => '?v=461',
    };

    const res = await syncAlbumVoicesToGateway({
      characterIds: [3],
      lockedOnly: true,
      assetMap,
      requireFn: null,
      apiClient,
      cfg: { url: 'https://assets.283-studio.org', token: 'test-token' },
    });

    expect(calls).toEqual(['characterAlbums/characters/3']);
    expect(res.uploadedTracks).toBe(1);
    expect(res.skippedTracks).toBe(1);
    expect(res.missingInAssetMap).toBe(1);
    expect(res.failedTracks).toBe(0);
    expect(uploaded).toHaveLength(1);
    expect(uploaded[0].url).toContain(
      '/api/upload/sounds/voice/support_idols/2040020170/mypage_support_idol_talking_03.m4a',
    );
    expect(uploaded[0].ct).toBe('audio/mp4');
  });

  it('filters homeOnly voices, exports metadata without audio IO, and splits r2-hit vs fallback-archived', async () => {
    const prelude = [
      { id: '204001022001', voice: 'mypage_prelude_voice_001_01', voiceName: 'プレコレ①' },
    ];
    const plan = buildAlbumVoicePlan(
      {
        id: 1,
        idolCostumes: [{ characterId: 1, isPrelude: true, isReleased: false }],
        voices: [
          {
            voiceId: 1,
            voice: 'home_locked',
            voiceType: 'home',
            title: 'ホーム①',
            characterTrustLevelComment: '信赖度台词测试',
            isReleased: false,
          },
          { voiceId: 2, voice: 'other_locked', voiceType: 'audition', isReleased: false },
          { voiceId: 3, voice: 'home_open', voiceType: 'home', isReleased: true },
        ],
      },
      1,
      prelude,
      { lockedOnly: true, homeOnly: true },
    );

    expect(plan?.homeCount).toBe(3);
    expect(plan?.homeLockedCount).toBe(2);
    expect(plan?.trustCommentsCount).toBe(1);
    expect(plan?.planned.map((p) => p.voice)).toEqual(['home_locked', 'mypage_prelude_voice_001_01']);
    expect(plan?.planned[0].characterTrustLevelComment).toBe('信赖度台词测试');

    // skipAudio=true avoids HEAD, PUT, and CDN fetch
    const gmSpy = vi.fn(
      (req: { onload?: (res: { status: number; responseHeaders: string; responseText: string }) => void }) => {
        req.onload?.({ status: 404, responseHeaders: '', responseText: '' });
        return { abort: () => {} };
      },
    );
    const fetchSpy = vi.fn();
    vi.stubGlobal('GM_xmlhttpRequest', gmSpy);
    vi.stubGlobal('fetch', fetchSpy);

    const apiClient = {
      post: vi.fn(async () => ({
        body: {
          id: 3,
          idolCostumes: [],
          voices: [
            { voiceId: 1, voice: 'r2_home', voiceType: 'home', isReleased: false },
            { voiceId: 2, voice: 'fb_home', voiceType: 'home', isReleased: false },
            { voiceId: 3, voice: 'non_home', voiceType: 'battle', isReleased: false },
          ],
        },
      })),
    };

    const listOnly = await syncAlbumVoicesToGateway({
      characterIds: [3],
      lockedOnly: true,
      homeOnly: true,
      skipAudio: true,
      assetMap: null,
      requireFn: null,
      apiClient,
      cfg: { url: 'https://assets.283-studio.org', token: '' },
    });
    expect(gmSpy).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(listOnly.items.map((i) => i.voice)).toEqual(['r2_home', 'fb_home']);

    // Audio mode splits r2-hit vs fallback-archived
    gmSpy.mockImplementation(
      (req: {
        url?: string;
        onload?: (res: { status: number; responseHeaders: string; responseText: string }) => void;
      }) => {
        const src = req.url?.includes('r2_home.m4a') ? 'r2-hit' : 'fallback-archived';
        req.onload?.({
          status: 200,
          responseHeaders: `x-asset-source: ${src}\r\n`,
          responseText: '',
        });
        return { abort: () => {} };
      },
    );

    const synced = await syncAlbumVoicesToGateway({
      characterIds: [3],
      lockedOnly: true,
      homeOnly: true,
      assetMap: {
        getUrls: () => [
          'https://shinycolors.enza.fun/assets/sounds/voice/characters/003/r2_home.m4a',
          'https://shinycolors.enza.fun/assets/sounds/voice/characters/003/fb_home.m4a',
        ],
        getQueryString: () => '?v=461',
      },
      requireFn: null,
      apiClient,
      cfg: { url: 'https://assets.283-studio.org', token: 'test-token' },
    });
    expect(synced.r2HitTracks).toBe(1);
    expect(synced.fallbackArchivedTracks).toBe(1);
    expect(synced.skippedTracks).toBe(2);
    expect(synced.uploadedTracks).toBe(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
