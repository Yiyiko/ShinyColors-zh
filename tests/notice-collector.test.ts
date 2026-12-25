import { describe, expect, it } from 'vitest';
import {
  buildAnnounceFolderPath,
  buildAnnounceListQuery,
  deterministicNoticeImageRelPath,
  rewriteNoticeHtmlImageUrls,
  sanitizeAndExtractNoticeHtml,
} from '../src/dev/notice-collector';
import { isFreshNoticeSyncCommand } from '../src/dev/notice-sync-bridge';

describe('notice collector pure helpers', () => {
  it('serializes announce list query with arrayFormat none matching app.js module 86663', () => {
    const qs = buildAnnounceListQuery(['problem', 'maintenance'], 25, 50);
    expect(qs).toBe('filter=problem&filter=maintenance&limit=25&offset=50');
  });

  it('builds official admin folderPath with 8-digit zero-padded id and optional hash prefix', () => {
    expect(buildAnnounceFolderPath('1234', 'abc987')).toBe('upload/announces/abc987_00001234');
    expect(buildAnnounceFolderPath(42)).toBe('upload/announces/00000042');
  });

  it('sanitizes notice HTML, strips scripts/handlers, extracts plain text & image refs, and rewrites URLs', () => {
    const rawHtml = `
      <style>.title { color: red; background: url('/assets/upload/announces/bg.png?v=2'); }</style>
      <div class="box" onclick="alert(1)">
        <p>限定入り HAPPY BIRTHDAY 甘奈スタンプガシャ 開催！</p>
        <img src="/assets/upload/announces/00001001/banner.png?v=123" onerror="evil()" />
        <a href="javascript:void(0)">bad</a>
        <script>window.__pwned = true;</script>
      </div>
    `;

    const res = sanitizeAndExtractNoticeHtml(rawHtml, 'https://shinycolors.enza.fun/');
    expect(res.sanitizedHtml).not.toContain('<script');
    expect(res.sanitizedHtml).not.toContain('onclick');
    expect(res.sanitizedHtml).not.toContain('onerror');
    expect(res.sanitizedHtml).not.toContain('javascript:');
    expect(res.plainText).toContain('限定入り HAPPY BIRTHDAY 甘奈スタンプガシャ 開催！');
    expect(res.plainText).not.toContain('color: red');
    expect(res.imageRefs.map((r) => r.resolvedUrl)).toEqual([
      'https://shinycolors.enza.fun/assets/upload/announces/00001001/banner.png?v=123',
      'https://shinycolors.enza.fun/assets/upload/announces/bg.png?v=2',
    ]);

    const imgPath = deterministicNoticeImageRelPath(res.imageRefs[0].resolvedUrl, 'image/png');
    expect(imgPath).toMatch(/^announces\/images\/[0-9a-f]{16}\.png$/);

    const rewritten = rewriteNoticeHtmlImageUrls(
      res.sanitizedHtml,
      new Map([[res.imageRefs[0].raw, `https://assets.283-studio.org/assets/${imgPath}`]]),
    );
    expect(rewritten).toContain(`https://assets.283-studio.org/assets/${imgPath}`);
  });

  it('validates fresh cross-tab sync commands and rejects stale/malformed commands', () => {
    const now = 1_798_000_000_000;
    expect(
      isFreshNoticeSyncCommand({ requestId: 'req-1', action: 'start', mode: 'incremental', ts: now - 5_000 }, now),
    ).toBe(true);
    expect(
      isFreshNoticeSyncCommand({ requestId: 'req-old', action: 'start', mode: 'full', ts: now - 90_000 }, now),
    ).toBe(false);
    expect(isFreshNoticeSyncCommand({ requestId: '', action: 'ping', ts: now }, now)).toBe(false);
    expect(isFreshNoticeSyncCommand({ requestId: 'req-bad', action: 'delete', ts: now }, now)).toBe(false);
  });
});
