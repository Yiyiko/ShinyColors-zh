import { describe, expect, it } from 'vitest';
import {
  buildRadarCatalogUpsertItems,
  clearObservedOfficialCards,
  deriveCharacterIdFromCardId,
  discoverCardIdsFromUrls,
  discoverStaticVoiceJsonsFromUrls,
  discoverWhisperAssetsFromUrls,
  extractCardMetaFromStatusMax,
  extractWhisperMetaFromStatusMax,
  getObservedOfficialCards,
  guessAudioContentType,
  isLikelyAudioBuffer,
  recordObservedOfficialCardsFromApi,
  selectOfficialNewCardCandidates,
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

  it('discovers P/S card IDs directly from official ASSET_MAP URLs without third-party APIs', () => {
    const urls = [
      'https://cdn.example/images/content/idols/icon/1040010310.webp?v=1',
      'images/content/idols/card/1040010310.jpg',
      'movies/idols/card/1040040250.mp4',
      'images/content/support_idols/card/2040210250.jpg',
      'sounds/voice/whisper/2040240170/204024017001.m4a',
      'images/content/game_event/banner/00180.png',
      'json/produce_events/200103101.json',
    ];

    const discovered = discoverCardIdsFromUrls(urls);
    expect(discovered.produceIds).toEqual(['1040010310', '1040040250']);
    expect(discovered.supportIds).toEqual(['2040210250', '2040240170']);
    expect(deriveCharacterIdFromCardId('1040010310')).toBe('1');
    expect(deriveCharacterIdFromCardId('2040240170')).toBe('24');
    expect(deriveCharacterIdFromCardId('invalid')).toBeUndefined();
  });

  it('prioritizes missing official cards matching radar new stories over older or promo cards', () => {
    const selected = selectOfficialNewCardCandidates({
      discovered: {
        produceIds: ['1040010310', '1040040250', '1940010020', '1040020100'],
        supportIds: ['2040210250', '2040210240'],
      },
      existingCardIds: new Set(['2040210240']),
      radarNewEntries: [
        {
          path: 'produce_events/200402501.json',
          category: 'produce_events',
          storyId: '200402501',
          characterId: '004',
          characterName: '月冈恋钟',
          cardType: 'Produce',
          cardSequence: '025',
          storySequence: '01',
        },
        {
          path: 'produce_events/302102501.json',
          category: 'produce_events',
          storyId: '302102501',
          characterId: '021',
          characterName: '樋口圆香',
          cardType: 'Support',
          cardSequence: '025',
          storySequence: '01',
        },
      ],
      limit: 10,
    });

    expect(selected.map((c) => c.enzaId)).toEqual([
      '2040210250',
      '1040040250',
      '1040010310',
      '1040020100',
      '1940010020',
    ]);
    expect(selected[0].matchedRadar).toBe(true);
    expect(selected[1].matchedRadar).toBe(true);
    expect(selected[2].matchedRadar).toBe(false);
  });

  it('builds R2 catalog upsert items for preloaded cards, gameEvents, and specialEvents', () => {
    const items = buildRadarCatalogUpsertItems({
      readyPaths: [
        'game_event_communications/400110502.json',
        'game_event_communications/400110501.json',
        'game_event_communications/400110001.json', // already in catalog
        'special_communications/490290099.json',
        'produce_events/200402501.json',
        'produce_events/200402511.json',
      ],
      existingStoryPaths: new Set(['game_event_communications/400110001.json']),
      nowUnix: 1797480000,
    });

    expect(items).toEqual([
      {
        group: 'produceIdolEvents',
        entry: {
          characterId: '4',
          openAt: 1797480000,
          name: '【待命名新卡 月冈恋钟】P卡 #025',
          communications: [
            {
              name: '第1話',
              title: 'Episode 01',
              jsonPath: 'produce_events/200402501.json',
            },
            {
              name: 'True End',
              title: 'True End',
              jsonPath: 'produce_events/200402511.json',
            },
          ],
        },
      },
      {
        group: 'gameEvents',
        entry: {
          openAt: 1797480000,
          name: '活动剧情 #4001105',
          communications: [
            {
              name: 'オープニング',
              title: 'Episode 01',
              jsonPath: 'game_event_communications/400110501.json',
            },
            {
              name: '第1話',
              title: 'Episode 02',
              jsonPath: 'game_event_communications/400110502.json',
            },
          ],
        },
      },
      {
        group: 'specialEvents',
        entry: {
          openAt: 1797480000,
          name: '特别剧情 #490290099',
          communications: [
            {
              name: '490290099',
              title: '490290099',
              jsonPath: 'special_communications/490290099.json',
            },
          ],
        },
      },
    ]);
  });

  it('uses epNum for gapped/incremental episodes, handles S-cards, and deduplicates special stories', () => {
    const items = buildRadarCatalogUpsertItems({
      readyPaths: [
        'produce_events/300303103.json', // gapped S-card episode 03
        'game_event_communications/400110502.json', // episode 02 only (01 already in catalog)
        'special_communications/4902008014.json',
        'assets/json/special_communications/4902008014.json', // duplicate normalized path
      ],
      existingStoryPaths: new Set(['game_event_communications/400110501.json']),
      nowUnix: 1797480000,
    });

    expect(items).toEqual([
      {
        group: 'supportIdolEvents',
        entry: {
          characterId: '3',
          openAt: 1797480000,
          name: '【待命名新卡 八宫巡】S卡 #031',
          communications: [
            {
              name: '第3話',
              title: 'Episode 03',
              jsonPath: 'produce_events/300303103.json',
            },
          ],
        },
      },
      {
        group: 'gameEvents',
        entry: {
          openAt: 1797480000,
          name: '活动剧情 #4001105',
          communications: [
            {
              name: '第1話',
              title: 'Episode 02',
              jsonPath: 'game_event_communications/400110502.json',
            },
          ],
        },
      },
      {
        group: 'specialEvents',
        entry: {
          openAt: 1797480000,
          name: '特别剧情 #4902008014',
          communications: [
            {
              name: '4902008014',
              title: '4902008014',
              jsonPath: 'special_communications/4902008014.json',
            },
          ],
        },
      },
    ]);
  });

  it('passively captures already-released P/S card hashes and merges events from gacha & statusMax responses', () => {
    clearObservedOfficialCards();
    // Unrelated route should be ignored
    expect(
      recordObservedOfficialCardsFromApi('myPage', {
        idol: { id: '1040010320', hash: '0123456789abcdef0123456789abcdef', name: 'ignored' },
      }),
    ).toBe(0);

    // Gacha response provides live card id + hash + name (no events yet)
    expect(
      recordObservedOfficialCardsFromApi('gachas/1234', {
        pickupIdols: [
          {
            id: '2040140260',
            hash: 'abcdef0123456789abcdef0123456789',
            name: '【新卡测试】大崎 甘奈',
          },
        ],
      }),
    ).toBe(1);

    // Subsequent statusMax enriches the same observed card with story events
    expect(
      recordObservedOfficialCardsFromApi('userSupportIdols/statusMax', {
        supportIdol: {
          id: '2040140260',
          hash: 'abcdef0123456789abcdef0123456789',
          name: '【新卡测试】大崎 甘奈',
          produceSupportIdolEvents: [{ id: '301402901', title: 'はじまり' }],
        },
      }),
    ).toBe(1);

    const list = getObservedOfficialCards();
    expect(list).toHaveLength(1);
    expect(list[0]).toEqual({
      cardId: '2040140260',
      isProduce: false,
      cardHash: 'abcdef0123456789abcdef0123456789',
      cardName: '【新卡测试】大崎 甘奈',
      events: [{ eventId: '301402901', title: 'はじまり' }],
    });
    clearObservedOfficialCards();
  });
});
