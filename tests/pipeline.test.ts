import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildDataDist } from '../pipeline/build';
import { lintStoryCsvContent } from '../pipeline/lint';
import { mergeStoryLayers } from '../pipeline/merge';

describe('P4 translation data pipeline', () => {
  const tmpDirs: string[] = [];

  const makeTmp = (): string => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sczh-pipe-'));
    tmpDirs.push(dir);
    return dir;
  };

  afterEach(() => {
    for (const dir of tmpDirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('enforces upstream > local > ai priority and flags superseded AI stories', () => {
    const root = makeTmp();
    const write = (rel: string, content: string) => {
      const full = path.join(root, rel);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, content, 'utf8');
    };

    const mkStory = (info: string, translator: string, line: string) =>
      `id,name,text,trans\n1000000000001,真乃,おはよう,${line}\ninfo,${info},,\n译者,${translator},,\n`;

    // Same story exists in upstream, local, and ai -> upstream wins, ai flagged superseded
    write('data/upstream/story/真乃/s1.csv', mkStory('mypage_communications/101.json', '社区译者', '社区版'));
    write('data/local/story/真乃/s1.csv', mkStory('mypage_communications/101.json', '本地译者', '本地版'));
    write('data/ai/story/真乃/s1.csv', mkStory('mypage_communications/101.json', 'AI(Gemini)', 'AI版'));

    // Story exists only in local and ai -> local wins, ai flagged superseded
    write('data/local/story/灯织/s2.csv', mkStory('mypage_communications/102.json', '本地译者', '本地独家'));
    write('data/ai/story/灯织/s2.csv', mkStory('mypage_communications/102.json', 'AI(Gemini)', 'AI被覆盖'));

    // Story exists only in ai -> ai kept with isAI=true
    write('data/ai/story/巡/s3.csv', mkStory('mypage_communications/103.json', 'AI(Gemini)', 'AI补译'));

    const merged = mergeStoryLayers({
      upstreamDir: path.join(root, 'data/upstream'),
      localDir: path.join(root, 'data/local'),
      aiDir: path.join(root, 'data/ai'),
      baseDir: root,
    });

    expect(merged.stories.size).toBe(3);
    expect(merged.stories.get('mypage_communications/101.json')?.tier).toBe('upstream');
    expect(merged.stories.get('mypage_communications/101.json')?.isAI).toBe(false);
    expect(merged.stories.get('mypage_communications/102.json')?.tier).toBe('local');
    expect(merged.stories.get('mypage_communications/103.json')?.tier).toBe('ai');
    expect(merged.stories.get('mypage_communications/103.json')?.isAI).toBe(true);
    expect(merged.supersededAi).toHaveLength(2);
  });

  it('lints CSV structure errors and style-guide punctuation/length warnings', () => {
    const badCsv = [
      'id,name,text,trans',
      '1000000000001,真乃,おはよう,『你好』...真乃酱~八宮めぐる是一段超过了十七个字的台词测试行',
      'select,,はい,这个选项明显超过了十一个字限制',
    ].join('\n');

    const issues = lintStoryCsvContent(badCsv, 'bad.csv', { requireTranslator: true });
    const rules = issues.map((i) => i.rule);

    expect(rules).toContain('missing-info');
    expect(rules).toContain('missing-translator');
    expect(rules).toContain('punct-quotes');
    expect(rules).toContain('punct-tilde');
    expect(rules).toContain('punct-ellipsis');
    expect(rules).toContain('honorific-style');
    expect(rules).toContain('canonical-name');
    expect(rules).toContain('text-line-length');
    expect(rules).toContain('select-line-length');

    const goodCsv = [
      'id,name,text,trans',
      '1000000000001,真乃,おはよう,“早上好”……八宫巡～',
      'select,,はい,好的',
      'info,mypage_communications/101.json,,',
      '译者,测试译者,,',
    ].join('\n');
    expect(lintStoryCsvContent(goodCsv, 'good.csv')).toHaveLength(0);
  });

  it('builds dist/ manifest, story-index, merged type-text, and preserves userscript', () => {
    const root = makeTmp();
    const write = (rel: string, content: string) => {
      const full = path.join(root, rel);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, content, 'utf8');
    };

    write('package.json', JSON.stringify({ version: '0.2.0' }));
    write('dist/ShinyColors-zh.user.js', '// existing userscript');
    write('data/upstream/.upstream-meta.json', JSON.stringify({ commit: 'abc12345' }));
    write(
      'data/upstream/story/s1.csv',
      'id,name,text,trans\n1000000000001,真乃,おはよう,早上好\ninfo,produce_events/1.json,,\n译者,社区,,\n',
    );
    write(
      'data/ai/story/s2.csv',
      'id,name,text,trans\n1000000000002,灯织,こんばんは,晚上好\ninfo,produce_events/2.json,,\n译者,AI(Gemini),,\n',
    );
    write('data/upstream/phrase.csv', 'id,text,trans\nhome.title,ホーム,主页\n');
    write('data/local/phrase.csv', 'id,text,trans\nhome.title,ホーム,本地不应覆盖上游\nextra.key,テスト,测试\n');
    write('data/upstream/type-text/mano.csv', 'text,trans\n頑張ろう,加油\n');
    write('data/upstream/type-text.csv', 'text,trans\nよろしく,请多关照\n未翻訳の台詞,\n');
    write('data/local/type-text.csv', 'text,trans\nよろしく,本地不应覆盖上游\n未翻訳の台詞,本地补齐译文\n');
    write('data/upstream/etc/image.csv', 'name,url,version\nimages/ui/my_page/parts.json_image,my_page_parts.png,48\nimages/ui/album/parts.json_image,album_parts.png,19\n');
    write('data/local/etc/image.csv', 'name,url,version\nimages/ui/my_page/parts.json_image,my_page_parts.png,50\n');
    write('data/upstream/image/my_page_parts.png', 'OLD_IMG');
    write('data/local/image/my_page_parts.png', 'NEW_V50_IMG');
    write('data/upstream/font/heiti.woff2', 'OLD_FONT');
    write('data/local/font/heiti.woff2', 'NEW_UNIFIED_FONT');

    const { manifest, report } = buildDataDist({ rootDir: root });

    expect(manifest.version).toBe('0.2.0');
    expect(manifest.upstreamCommit).toBe('abc12345');
    expect(report.stats.stories).toBe(2);
    expect(report.stats.aiStories).toBe(1);

    // Existing userscript must be preserved
    expect(fs.existsSync(path.join(root, 'dist/ShinyColors-zh.user.js'))).toBe(true);
    expect(fs.existsSync(path.join(root, 'dist/manifest.json'))).toBe(true);
    expect(fs.existsSync(path.join(root, 'dist/story-index.json'))).toBe(true);
    expect(fs.existsSync(path.join(root, 'dist/index.html'))).toBe(true);
    const installHtml = fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8');
    expect(installHtml).toContain('方案 3');
    expect(installHtml).toContain('方案 4A');
    expect(installHtml).toContain('方案 4B');
    expect(installHtml).toContain('glm-4-flash');
    expect(installHtml).toContain('Firefox Android');
    expect(installHtml).toContain('Kiwi');
    expect(installHtml).toContain('X 浏览器');
    expect(installHtml).toContain('BGM 后台播放');
    expect(installHtml).toContain('edge://extensions');

    const storyIndex = JSON.parse(fs.readFileSync(path.join(root, 'dist/story-index.json'), 'utf8'));
    expect(storyIndex).toHaveLength(2);
    expect(storyIndex[0][0]).toBe('produce_events/1.json');
    expect(storyIndex[1][0]).toBe('produce_events/2.json');
    expect(storyIndex[1][2]).toBe(true);

    // Phrase merge respected upstream > local while adding local-only extra.key
    const phraseCsv = fs.readFileSync(path.join(root, 'dist/data/phrase.csv'), 'utf8');
    expect(phraseCsv).toContain('home.title,ホーム,主页');
    expect(phraseCsv).toContain('extra.key,テスト,测试');

    // Type-text merged sub-files + root file, and local filled empty upstream trans
    const typeTextCsv = fs.readFileSync(path.join(root, 'dist/data/type-text.csv'), 'utf8');
    expect(typeTextCsv).toContain('頑張ろう,加油');
    expect(typeTextCsv).toContain('よろしく,请多关照');
    expect(typeTextCsv).toContain('未翻訳の台詞,本地补齐译文');
    expect(typeTextCsv).not.toContain('本地不应覆盖上游');

    // Local newer-version UI atlas & image.csv override upstream while preserving other upstream rows
    const imageCsv = fs.readFileSync(path.join(root, 'dist/data/etc/image.csv'), 'utf8');
    expect(imageCsv).toContain('images/ui/my_page/parts.json_image,my_page_parts.png,50');
    expect(imageCsv).toContain('images/ui/album/parts.json_image,album_parts.png,19');
    expect(fs.readFileSync(path.join(root, 'dist/data/image/my_page_parts.png'), 'utf8')).toBe('NEW_V50_IMG');
    expect(fs.readFileSync(path.join(root, 'dist/data/font/heiti.woff2'), 'utf8')).toBe('NEW_UNIFIED_FONT');
  });

  it('fills only empty trans rows in upstream stories via story-patches.csv with local > ai priority', () => {
    const root = makeTmp();
    const write = (rel: string, content: string) => {
      const full = path.join(root, rel);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, content, 'utf8');
    };

    write('package.json', JSON.stringify({ version: '0.3.3' }));
    write(
      'data/upstream/story/s1.csv',
      [
        'id,name,text,trans',
        '1000000000001,真乃,おはよう,社区已有译文',
        '1000000000002,真乃,ありがとう,',
        '0000000000000,プロデューサー,また明日な,',
        'info,produce_events/10.json,,',
        '译者,社区,,',
      ].join('\n') + '\n',
    );
    write(
      'data/local/story-patches.csv',
      [
        'info,id,text,trans',
        'produce_events/10.json,1000000000001,おはよう,本地不应覆盖已有译文',
        'produce_events/10.json,1000000000002,ありがとう,本地优先补洞',
      ].join('\n') + '\n',
    );
    write(
      'data/ai/story-patches.csv',
      [
        'info,id,text,trans',
        'produce_events/10.json,1000000000002,ありがとう,AI不应覆盖本地补洞',
        'produce_events/10.json,0000000000000,また明日な,明天见',
        'produce_events/999.json,0000000000000,存在しない,应安全忽略',
      ].join('\n') + '\n',
    );

    const { report } = buildDataDist({ rootDir: root });
    expect(report.stats.stories).toBe(1);
    expect(report.stats.upstreamStories).toBe(1);
    expect(report.stats.supersededAiCount).toBe(0);
    expect(report.stats.patchedStories).toBe(1);
    expect(report.stats.patchedStoryRows).toBe(2);

    const storyIndex = JSON.parse(fs.readFileSync(path.join(root, 'dist/story-index.json'), 'utf8'));
    const emittedCsv = fs.readFileSync(
      path.join(root, `dist/data/story/${storyIndex[0][1]}.csv`),
      'utf8',
    );
    expect(emittedCsv).toContain('1000000000001,真乃,おはよう,社区已有译文');
    expect(emittedCsv).toContain('1000000000002,真乃,ありがとう,本地优先补洞');
    expect(emittedCsv).toContain('0000000000000,プロデューサー,また明日な,明天见');
    expect(emittedCsv).not.toContain('本地不应覆盖已有译文');
    expect(emittedCsv).not.toContain('AI不应覆盖本地补洞');
  });

  it('merges SCTranslationData-zh .upstream-ai layer below upstream and local', () => {
    const root = makeTmp();
    const write = (rel: string, content: string) => {
      const full = path.join(root, rel);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, content, 'utf8');
    };
    write('package.json', JSON.stringify({ version: '0.3.6' }));
    write(
      'data/upstream/story/櫻木真乃/s1.csv',
      'id,name,text,trans\n1000000000001,真乃,おはよう,人工译文\ninfo,produce_events/101.json,,\n译者,人工,,\n',
    );
    write(
      'data/upstream/.upstream-ai/story/produce_events/101.csv',
      'id,name,text,trans\n1000000000001,真乃,おはよう,数据仓AI被覆盖\ninfo,produce_events/101.json,,\n译者,AI(deepseek-v4.1-flash),,\n',
    );
    write(
      'data/upstream/.upstream-ai/story/produce_events/102.csv',
      'id,name,text,trans\n1000000000002,灯织,こんばんは,数据仓AI兜底\ninfo,produce_events/102.json,,\n译者,AI(deepseek-v4.1-flash),,\n',
    );

    const { report } = buildDataDist({ rootDir: root });
    expect(report.stats.stories).toBe(2);
    expect(report.stats.upstreamStories).toBe(1);
    expect(report.stats.aiStories).toBe(1);
    expect(report.stats.supersededAiCount).toBe(1);
  });

  it('row-merges etc/*.csv with upstream > local > ai > .upstream-ai while preserving etc/image.csv local priority', () => {
    const root = makeTmp();
    const write = (rel: string, content: string) => {
      const full = path.join(root, rel);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, content, 'utf8');
    };

    write('package.json', JSON.stringify({ version: '0.3.18' }));
    // Stale .upstream-ai common.csv must be overridden by repo data/ai/common.csv and data/local/common.csv
    write('data/upstream/.upstream-ai/common.csv', 'text,trans\nフォトカード,照片卡\n変更,更换\n旧词条,旧译文\n');
    write('data/ai/common.csv', 'text,trans\nフォトカード,卡牌\n変更,变更\n');
    write('data/local/common.csv', 'text,trans\nテクニック,技术\n');

    // etc/idol-name.csv row merge: upstream > local
    write('data/upstream/etc/idol-name.csv', 'name,trans\n櫻木 真乃,樱木 真乃\n');
    write('data/local/etc/idol-name.csv', 'name,trans\n櫻木 真乃,不应覆盖上游\n櫻木真乃,樱木真乃\n鈴木羽那,铃木羽那\n');

    // etc/support-skill.csv row merge: upstream > local
    write('data/upstream/etc/support-skill.csv', 'text,trans,type\nメンタル,Mental,noun\n');
    write('data/local/etc/support-skill.csv', 'text,trans,type\nメンタルの減少量％CUT,Mental减少量％CUT,\n');

    // local-only etc/poker.csv emitted to dist/data/etc/poker.csv
    write('data/local/etc/poker.csv', 'text,trans,type\nハイカード,高牌,hand\n');

    // etc/image.csv MUST still prioritize local > upstream
    write('data/upstream/etc/image.csv', 'name,url,version\nimages/ui/poker/parts.json_image,poker_parts.png,1\n');
    write('data/local/etc/image.csv', 'name,url,version\nimages/ui/poker/parts.json_image,poker_parts.png,5\n');

    const { manifest } = buildDataDist({ rootDir: root });
    expect(manifest.files['data/etc/poker.csv']).toBeTruthy();

    const commonCsv = fs.readFileSync(path.join(root, 'dist/data/common.csv'), 'utf8');
    expect(commonCsv).toContain('フォトカード,卡牌');
    expect(commonCsv).not.toContain('照片卡');
    expect(commonCsv).toContain('変更,变更');
    expect(commonCsv).not.toContain('更换');
    expect(commonCsv).toContain('テクニック,技术');
    expect(commonCsv).toContain('旧词条,旧译文');

    const idolNameCsv = fs.readFileSync(path.join(root, 'dist/data/etc/idol-name.csv'), 'utf8');
    expect(idolNameCsv).toContain('櫻木 真乃,樱木 真乃');
    expect(idolNameCsv).not.toContain('不应覆盖上游');
    expect(idolNameCsv).toContain('櫻木真乃,樱木真乃');
    expect(idolNameCsv).toContain('鈴木羽那,铃木羽那');

    const supportCsv = fs.readFileSync(path.join(root, 'dist/data/etc/support-skill.csv'), 'utf8');
    expect(supportCsv).toContain('メンタル,Mental,noun');
    expect(supportCsv).toContain('メンタルの減少量％CUT,Mental减少量％CUT,');

    const imageCsv = fs.readFileSync(path.join(root, 'dist/data/etc/image.csv'), 'utf8');
    expect(imageCsv).toContain('images/ui/poker/parts.json_image,poker_parts.png,5');
  });
});
