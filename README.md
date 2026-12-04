# ShinyColors-zh

偶像大师闪耀色彩（THE iDOLM@STER SHINY COLORS）网页版中文汉化脚本与自动化翻译数据发布流水线，支持 **PC 桌面端（Firefox / Chrome / Edge）** 与 **移动端（Firefox Android / Kiwi / X 浏览器）**，主测桌面版 **Firefox + Violentmonkey（暴力猴）**。

> **重要声明**：
> 1. 录制包含他人译文的剧情视频发布至公开网站前，请先取得对应译者同意。
> 2. 本仓库代码采用 [MIT License](./LICENSE) 开源；社区中文译文数据直接复用自 [`ShinyGroup/SCTranslationData`](https://github.com/ShinyGroup/SCTranslationData) 并保留全部译者署名，本项目不主张对社区译文的版权。
> 3. 本项目仅在浏览器内存中替换游戏客户端已解密加载的显示文本与 UI 贴图，不逆向加密算法、不篡改请求内容、不提供任何自动化操作功能。

---

## 安装指南

- **一键安装页**：https://yiyiko.github.io/ShinyColors-zh/
- **脚本直链**：https://yiyiko.github.io/ShinyColors-zh/ShinyColors-zh.user.js
- **备用镜像（jsDelivr）**：https://cdn.jsdelivr.net/gh/Yiyiko/ShinyColors-zh@gh-pages/ShinyColors-zh.user.js

### 桌面端（Firefox / Edge / Chrome）

1. 安装油猴管理器扩展：
   - **Firefox（首选）**：安装 [Violentmonkey（暴力猴）](https://addons.mozilla.org/firefox/addon/violentmonkey/)。
   - **Edge / Chrome**：安装 **Tampermonkey（篡改猴）** 或 Violentmonkey；Edge/Chrome（MV3）需到 `edge://extensions` 开启 **「开发人员模式」**（新版 Chromium 需在扩展详情页开启 **「允许用户脚本」**）。
2. 访问 [一键安装页](https://yiyiko.github.io/ShinyColors-zh/) 点击安装脚本（后续通过 `@updateURL` 自动检查更新）。
3. 打开游戏 https://shinycolors.enza.fun/ 即可自动加载汉化。

### 手机端（Firefox Android / Kiwi / X 浏览器）

| 浏览器 | 安装方式 | 面板入口 |
|---|---|---|
| **Firefox Android** | 扩展商店安装 **Violentmonkey** → 打开一键安装页安装脚本 | 扩展菜单 或 **页内悬浮入口** |
| **Kiwi / Lemur / Edge Canary (Android)** | 在扩展页从 Chrome 应用商店安装 **Violentmonkey / Tampermonkey** → 打开一键安装页安装 | 扩展菜单 或 **页内悬浮入口** |
| **X 浏览器（Android）** | 直接访问脚本直链安装，或在「脚本管理 → 添加外部脚本」粘贴脚本直链 | 直接点屏幕边缘的 **页内半透明悬浮入口（`中`）** |

> **提示**：移动端与缺少 `GM_registerMenuCommand` 的浏览器会**自动显示页内悬浮入口**，支持自由拖动与松手自动贴边；普通 PC 桌面端（键鼠 + 有油猴菜单）默认隐藏悬浮入口保持画面整洁，随时可在油猴菜单或控制面板中切换显示。

---

## 核心功能亮点

### 1. 双语字幕三方案（实时生效，不污染游戏履历 Log）

可在油猴菜单或悬浮入口打开 **双语字幕设置**，支持以下方案实时切换与预览：

| 方案 | 说明 | 适用场景 |
|---|---|---|
| **关闭双语（默认）** | 仅显示中文译文，保持原版简洁对话框 | 纯中文流畅游玩 |
| **方案 3 · 框内双层** | 原版白框内上层小号日文 + 下层主号中文，自动缩字换行零溢出 | 原生一体视觉 |
| **方案 4A · 悬浮日文条** | 白框内保留完整大字中文，框顶悬浮毛玻璃日文条，支持划词与一键复制 | 日语学习、查词对照 |
| **方案 4B · 底部番剧字幕** | 白框保留原版日文，画布下方/底部居中大字描边中文字幕，已适配挖孔与手势条安全区 | 双语录屏、番剧观感 |

- **打字速度控制**：默认开启 **按主台词时长等比例缩放**，使次字幕与主台词同步收尾且零闪烁；关闭等比例开关后，可通过 **自定义打字速度滑块（5–60 字/秒）** 自由设定流速。

### 2. 实时机翻配置（默认关闭，按需开启）

为避免低配手机或弱网环境下产生额外请求与卡顿，**实时机翻默认关闭**；遇到尚未有社区/离线译文的新活动剧情或语音时，可在 **实时机翻设置** 中按需勾选开启。

- 严格遵守优先级：`社区人工 > 本地人工 > 离线 AI > 实时机翻`，译文自动缓存于本地 IndexedDB，重看零延迟；API Key 仅保存在本机 `localStorage`，绝不上传。
- **推荐国内免费 / 低门槛模型向导**：
  1. **智谱 BigModel（国内直连 · 免费模型）**：前往 [智谱开放平台](https://open.bigmodel.cn/) 注册领取 API Key，预设选「智谱 BigModel」，模型保持 `glm-4-flash` 即可免费直连使用。
  2. **硅基流动 SiliconFlow（国内直连）**：前往 [SiliconFlow](https://siliconflow.cn/) 注册领 Key，预设选「硅基流动」，`Qwen/Qwen2.5-7B-Instruct` 等模型支持免费/极低成本调用。
  3. **Google Gemini（免费层推荐）**：在 Google AI Studio 免费申请 Key，选择 `gemini-2.5-flash`，对二次元日文语境与角色口癖还原极佳。
  4. **OpenRouter（`:free` 免费模型） / DeepSeek / 本地 Ollama / 彩云小译**：内置全套预设，选择预设后只需填 Key 与模型名（Endpoint 与自定义系统提示词收纳在「高级选项」中）。
  5. **免 Key 免费保底**：无需申请任何 Key，内置 Google Chrome 扩展源 → Google GTX → MyMemory 三通道自动降级与 283 事务所角色译名修正。

### 3. BGM 后台播放与移动端安全区适配

- **BGM 后台播放（默认关闭）**：在油猴菜单、控制面板或悬浮入口一键开启后，切标签页或手机切后台时拦截页面静音事件，保持游戏 BGM 持续播放；随时可热关闭，无需刷新。
- **移动端横屏与安全区适配**：方案 4A/4B 字幕、Toast 提示与三大设置面板均已适配 `100dvh`、`visualViewport` 与 `env(safe-area-inset-*)`，避开挖孔/刘海与底部手势条。

---

## 菜单与快捷功能说明

为避免油猴扩展弹窗冗长，油猴菜单精简为 **4 项高频入口**（手机端可直接点击屏幕边缘的 `中` 悬浮入口）：

| 菜单项 | 说明 |
|---|---|
| **打开控制与诊断面板** | 顶部四宫格一键切换双语 / 机翻 / BGM 后台播放 / 页内悬浮入口，中部显示总开关、数据源与 6 大 Hook 状态胶囊；底部折叠抽屉收纳「译者与数据工具（剧情 CSV 导出/本地预览、未翻剧情与语音导出、自定义数据源 URL、清空缓存）」与「底层运行详情」 |
| **双语字幕设置** | 实时切换关闭 / 方案 3 / 方案 4A / 方案 4B，按当前方案精简显示对应字号、透明度与打字速度调节项 |
| **实时机翻设置** | 开关未翻剧情与语音自动机翻，支持免 Key 保底与 9 种 AI/NMT 预设，一键测试连接与清缓存 |
| **切换 BGM 后台播放** | 开启后切标签页/切后台不断音（默认关闭，随时热切换） |

---

## 常见问答（FAQ）

1. **手机端（如 X 浏览器）找不到油猴扩展菜单怎么办？**
   进入游戏后，屏幕右边缘会自动出现半透明的 `中` 悬浮胶囊，点击即可打开快捷菜单（双语、机翻、诊断、BGM 后台播放）；按住拖动可自由移动到任意位置并自动贴边。
2. **为什么默认关闭了实时机翻？开启后会变卡吗？**
   实时机翻会在遇到未翻译剧情或主页新语音时发起外部网络请求；部分弱网/代理环境可能造成语音加载等待，因此自 `v0.3.14` 起改为默认关闭。需要时在「实时机翻设置」勾选开启即可，已翻译结果会缓存在本地 IndexedDB，二次查看不会重复请求。
3. **切到其他标签页或手机切回桌面时 BGM 停了怎么办？**
   在油猴菜单、控制面板或悬浮入口中开启 **BGM 后台播放** 即可（即时生效，无需刷新页面）。
4. **双语字幕打字速度跟不上或闪烁怎么办？**
   打开 **双语字幕设置**，建议保持「按主台词时长等比例缩放次字幕速度」勾选；如需固定恒速，可取消勾选并拖动「自定义打字速度」滑块（5–60 字/秒）。
5. **国内网络访问 GitHub Pages 或默认机翻超时怎么办？**
   数据层会自动回退至 jsDelivr 镜像，也可在菜单中填写自定义数据源 URL；实时机翻推荐使用 **智谱 BigModel (`glm-4-flash`)** 或 **硅基流动 (`Qwen2.5-7B-Instruct`)**，国内直连稳定且提供免费额度。
6. **Edge 浏览器装好脚本没生效，或者玩起来掉帧/卡顿怎么办？**
   - **脚本没生效**：打开 `edge://extensions`，开启 **「开发人员模式」**，并在 Tampermonkey 扩展详情中开启 **「允许用户脚本」**，随后刷新游戏页（请确保脚本已更新至 `v0.3.16+`，已全面兼容 Tampermonkey `unsafeWindow` 沙盒并移除 V8 渲染热路径劫持）。
   - **画面掉帧/卡顿**：进入 `edge://settings/privacy`，将 `shinycolors.enza.fun` 加入 **「提高在 Web 上的安全性（增强安全性）」** 的例外列表（该功能会关闭 V8 JIT 导致 WebGL 游戏骤降至十几帧）；同时在 `edge://settings/system` 开启 **「使用图形加速」**，笔记本不插电时避免效率模式限频。

---

## 数据同步与优先级架构

GitHub Actions 每日定时（北京时间 04:00）自动从新一代结构化汉化资源仓库 [`Yiyiko/SCTranslationData-zh@main`](https://github.com/Yiyiko/SCTranslationData-zh)（承接整理自 [`ShinyGroup/SCTranslationData`](https://github.com/ShinyGroup/SCTranslationData)）拉取最新译文并构建发布至 `gh-pages` 分支。译者可使用配套桌面/网页端工作台 [**SC Translation Studio**](https://github.com/Yiyiko/SCTranslationStudio) 可视化检索未翻/AI 剧情、一键导出原文并留名投稿。合并同一剧情或词条时严格遵守：

`upstream（SCTranslationData-zh 人工层） > local（本项目人工修订） > upstream-ai / ai（AI 机翻补译）`

当社区上游补充了人工译文时，构建流水线会自动跳过对应 AI 译文，并在 `build-report.json` 中记录可清理清单。

---

## 本地开发与维护命令

```bash
# 安装依赖
pnpm install

# 类型检查与单元测试
pnpm typecheck
pnpm test

# 构建正式版 / P1 侦察版油猴脚本
pnpm build
pnpm run build:recon

# 启动本地侦察与静态数据联调服务（http://127.0.0.1:8787）
pnpm run dev:recon

# 完整数据同步、规范校验、构建与本地发布 gh-pages
pnpm run pipeline:sync
pnpm run pipeline:lint
pnpm run pipeline:build
pnpm run pipeline:deploy

# 离线 AI 补译（密钥仅通过环境变量传入，绝不写入仓库）
# 支持 GEMINI_API_KEY 或 OPENAI_API_KEY（+ 可选 OPENAI_BASE_URL）
$env:GEMINI_API_KEY = "<your-key>"
pnpm run pipeline:ai -- path/to/story.csv --model=gemini-2.5-flash
```

更多排查与协作说明请查看：
- 维护与故障排查指南：[docs/MAINTENANCE.md](./docs/MAINTENANCE.md)
- 翻译贡献指南：[docs/CONTRIBUTING.md](./docs/CONTRIBUTING.md)
- 静态侦察笔记：[docs/recon/STATIC_RECON.md](./docs/recon/STATIC_RECON.md)

---

## 致谢

- 感谢原项目 [`biuuu/ShinyColors`](https://github.com/biuuu/ShinyColors) 的开拓性设计与实现
- 感谢 [`ShinyGroup/SCTranslationData`](https://github.com/ShinyGroup/SCTranslationData) 社区及其全体译者长期以来的无私贡献
