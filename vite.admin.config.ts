import { defineConfig } from 'vite';
import monkey from 'vite-plugin-monkey';
import pkg from './package.json' with { type: 'json' };

const REPO_OWNER = 'Yiyiko';
const REPO_NAME = 'ShinyColors-zh';
const PAGES_BASE = `https://${REPO_OWNER}.github.io/${REPO_NAME}`;
const REPO_URL = `https://github.com/${REPO_OWNER}/${REPO_NAME}`;

export default defineConfig({
  build: {
    emptyOutDir: false,
  },
  plugins: [
    monkey({
      entry: 'src/dev/admin-entry.ts',
      userscript: {
        name: '[维护者] 偶像大师闪耀色彩 (ShinyColors) 直采与雷达',
        namespace: `${REPO_URL}/admin`,
        version: `${pkg.version}-admin`,
        description:
          '维护者专用脚本：新剧情雷达、卡图/剧情/语音JSON/耳语/专辑语音直采到自有 R2 网关。普通玩家无需安装；可与正式汉化脚本共存。',
        icon: 'https://shinycolors.enza.fun/icon_192x192.png',
        author: REPO_OWNER,
        match: ['https://shinycolors.enza.fun/*'],
        'run-at': 'document-start',
        'inject-into': 'page',
        grant: ['GM_registerMenuCommand', 'GM_xmlhttpRequest', 'unsafeWindow'],
        connect: [
          'assets.283-studio.org',
          'api.shinycolors.moe',
          `${REPO_OWNER}.github.io`,
          'cdn.jsdelivr.net',
          'shinycolors.enza.fun',
        ],
        updateURL: `${PAGES_BASE}/ShinyColors-zh-admin.user.js`,
        downloadURL: `${PAGES_BASE}/ShinyColors-zh-admin.user.js`,
        supportURL: `${REPO_URL}/issues`,
      },
      build: {
        fileName: 'ShinyColors-zh-admin.user.js',
        autoGrant: false,
      },
    }),
  ],
});
