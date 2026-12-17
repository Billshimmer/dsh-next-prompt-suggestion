# 发布到 awesome-dsh-plugin：现状与收尾清单

> 依据：2026-12-17 阅读的 [contributing.md](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/blob/main/contributing.md)、[pull_request_template.md](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/blob/main/.github/pull_request_template.md)，以及 [DSH 插件开发文档](https://github.com/deepseek-ai/deepseek-harness)。  
> 这里的“插件市场”按文档所指向的 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) 收录流程执行；收录后的展示端包括 [dsh-market](https://github.com/dsh-market/dsh-market)。
>
> 最新进度：已实现“有依据的下一步”差异点及无依据时的上下文回退，通过 Host/Client 冒烟测试。公开包名已确定为 `dsh-next-prompt-suggestion`；GitHub 仓库为 <https://github.com/Billshimmer/dsh-next-prompt-suggestion>，文件已同步并已添加 `dsh-plugin` topic。真实截图仍待补齐；仓库创建于 2026-12-17，需满 1 天后才能提交收录 PR。
>
> 已填入仓库地址的投稿草稿：[awesome-dsh-plugin.draft.yml](awesome-dsh-plugin.draft.yml)；真实截图清单：[SCREENSHOTS.md](SCREENSHOTS.md)。

## 1. 当前插件是什么

`next-prompt-suggestion` 是 DeepSeek Harness 插件：一轮任务正常完成后，先从会话日志里提取一条可验证的继续工作依据，命中时用当前会话的模型路由生成“有依据的下一步”提示词，未有依据时则基于对话上下文给出参考建议，以输入框 placeholder 样式显示；用户按 **Tab** 后通过 `inputActions.setDraft(text)` 填入草稿，不会自动发送。打开尚无建议记录的旧会话时，Host 会在收到 `session/end-seed` 或客户端 `session.ensure` 后按需补生成，并按轮次去重。

“有依据”具体指三类锚点：**未解决的失败工具结果（优先）→ 未完成的 todo → 助手明确提出的确认问题**。命中时模型必须返回 `ANCHOR: E1` / `PROMPT: ...`，锚点不匹配的结果会被丢弃；三者都没有时仍会用当前会话模型基于对话上下文生成参考建议，不再跳过模型，也不伪造锚点。建议旁显示“依据 · …”或“参考 · 基于对话上下文”标签，按 Tab 只采纳建议正文。

现有组成：

| 文件 | 当前作用 |
| --- | --- |
| `index.js` | Host：监听会话事件、生成建议、写入 ignorable 插件记录、更新 `nextPromptSuggestion` projection、接收 `session.ensure`、提供诊断接口。 |
| `client.js` | Client：挂载 `conversation.input.overlay` 显示建议；捕获无修饰键 Tab；上报显示条件与 DOM 诊断。 |
| `cordis.patch.yml` | Bundle 注册和默认配置。 |
| `test/` | Host 冒烟测试、Client 渲染/Tab 冒烟测试、本地模块解析 hook。 |
| `README.md`、`CHANGELOG.md`、`LICENSE` | 中文使用说明、变更记录与 MIT 许可证。 |
| `docs/` | 投稿草稿、截图说明、发布清单与真实界面截图。 |

当前已经具备：

- `package.json` 已声明 `dsh.bundle.patch`、`dsh.client` 和三个官方 peerDependencies；`cordis.patch.yml` 存在。
- 是真实代码，无 build 步骤；`npm pack --dry-run` 检查通过。
- 有实际测试（Host/Client 冒烟）；`npm test` 输出 `SMOKE_OK` 与 `CLIENT_SMOKE_OK`。测试依赖本机 `DSH_INSTALL_DIR`、`DSH_PROFILE_DIR` 和 Electron Node。
- `README.md` 已按公开用户口径重写，包含证据规则、截图说明、配置、隐私、诊断和测试；`CHANGELOG.md`、`LICENSE`、`screenshots.json`、`.gitignore` 已补齐。
- `debug` 默认 `false`；显式开启后才写 info 级诊断日志。
- 已实现并测试“有依据的下一步”差异点及无依据时的对话上下文回退，投稿描述已同步为这项可验证行为。
- `screenshots.json` 与两张真实 DSH 界面截图已加入（`docs/screenshots/evidence-preview.png`、`context-preview.png`），分别展示“依据型建议”和“上下文回退建议”的 placeholder 状态。

已完成公开身份同步：`package.json.name`、`cordis.patch.yml.name`、`client.js` 的 ModuleLoader `id` 和测试断言均为 `dsh-next-prompt-suggestion`；仓库地址已写入 `package.json`、README、投稿草稿与本文。

仍待完成：

- 可选图标尚未添加（推荐项，不阻塞收录）。

## 2. 投稿到 awesome 仓库时的硬性检查

投稿内容只有一个文件：`data/plugins/<owner>__<repo>.yml`。**不要手改生成的 README；不要添加 npm 字段。**

```yaml
url: https://github.com/<owner>/<repo>
name: <owner>/<repo>
category: ui
description:
  en: "After a turn completes normally, suggests the next prompt as placeholder text in the DeepSeek Harness composer. It prefers a verifiable anchor — an unresolved failed tool result, an unfinished todo, or an explicit assistant question — and otherwise falls back to a conversation-context prediction. Shows a compact 依据/参考 label beside the suggestion, fills only the suggestion text into an editable draft on Tab without sending, and can backfill a completed session on demand."
  zh: "任务正常完成后，在 DeepSeek Harness 输入框的 placeholder 中给出下一步提示词：优先依据未解决的失败工具结果、未完成的 todo 或助手明确提出的确认问题；没有依据时基于对话上下文给出参考建议。建议旁显示简短的“依据”或“参考”标签，按 Tab 可只将建议正文填入可编辑草稿且不会自动发送。重新打开尚无建议的已完成会话时可按需补生成。"
```

说明：

- 文件名必须与 URL 推导出的 slug 一致，例如 `owner__repo.yml`；monorepo 子包才用 `owner__repo--packages-my-plugin.yml`。
- `url` 必须是 `https://github.com/owner/repo`；`name` 新投稿用 `owner/repo`。
- `category` 建议用 `ui`（输入框交互/展示增强）。不要写 `npm:` 字段；npm 关联由 registry 自动识别。
- 不含营销词，描述必须与实际代码一致；含英文冒号+空格时必须加引号。
- PR 只新增这一个文件，使用仓库 PR 模板，且单个 PR 最多 3 条。
- 仓库必须：公开、创建满 1 天、有 `dsh.bundle`、真实可安装、维护中、有 GitHub topic `dsh-plugin`。
- 合并/条件检查：在 awesome 仓库本地可运行 `npm ci && node scripts/generate-readme.mjs` 做条目校验和 README 预览；不要把生成出来的 README 作为投稿文件的一部分去提交。

投稿 PR 的 checklist：

- [ ] 只在 `data/plugins/` 新增自己的 YAML 文件
- [ ] 目标仓库有可安装的 `dsh.bundle`
- [x] 仓库已公开，已加 `dsh-plugin` topic
- [ ] 仓库创建满 1 天（本仓库创建于 2026-12-17）
- [ ] `category: ui`、描述准确且无夸张词
- [ ] 不手改/不提交生成的 README
- [ ] 如提供 `icon`/`tarball`，URL 为 GitHub 托管且类型正确

可选 YAML 字段（需要时才写）：

```yaml
icon: https://raw.githubusercontent.com/<owner>/<repo>/main/assets/icon-180.png
tarball: https://github.com/<owner>/<repo>/releases/download/v0.1.0/<name>-0.1.0.tgz
```

`icon` 用 GitHub 托管的位图（png/jpg/jpeg/webp，不接受 SVG），约 96px 方形显示；`tarball` 只在需要预构建包时提供，`latest/download/` 下文件名不能带版本号。

## 3. 插件仓库需要新增/修改的文件

| 优先级 | 文件 | 要做什么 |
| --- | --- | --- |
| 必需 | `package.json` | 改公开包名；补 `repository`、`homepage`、`bugs`、`license`、`author`、`keywords`；`files` 加上将来新增的 `screenshots.json`、`assets`、`docs`/`locale`；确认 `dsh.bundle` 保留。若用 scoped 包名，加 `publishConfig.access: "public"`。 |
| 必需 | `cordis.patch.yml` | 把 `name` 改成公开包名，并与 `package.json` 保持一致。 |
| 必需 | `client.js` | 把 `window.__ModuleLoader__.load` 的 `id` 改成公开包名；同时检查页内日志前缀是否仍合适。 |
| 必需 | `README.md` | 改成公开用户口径：是什么、截图、安装（`dsh plugin add <pkg>` 或本地 bundle）、首次使用、配置、隐私/额外模型调用说明、兼容版本、诊断、开发/测试。移除“本机当前 profile 已安装”的详情或移到本地开发说明。 |
| 推荐 | `LICENSE` | 选定许可证（例如 MIT）并补版权人；`package.json` 的 `license` 保持一致。 |
| 推荐 | `screenshots.json` + `assets/screenshot-*.png` | 1–8 张真实截图，至少一张展示空输入框中的预测文字与“Tab 采纳”，最好再有一张展示采纳后的草稿或旧会话补生成。文件需已提交到仓库。 |
| 推荐 | `assets/icon-180.png`（或 512px 方形） | 市场卡片图标，供 YAML 的 `icon:` 使用，也放一份在 `package.json` 旁。 |
| 推荐 | `.gitignore` | 忽略 `node_modules/`、`.DS_Store`、本地日志、临时包文件等。 |
| 推荐 | `CHANGELOG.md` | 至少记录 `0.1.0` 的首发能力和兼容的 DSH 版本。 |
| 可选 | `docs/DIAGNOSTICS.md`、`docs/DEVELOPMENT.md` | 当前 README 较长，可把排查日志/手动验收/测试拆出去，让 README 聚焦安装与使用。 |
| 可选 | `docs/DETAIL.md` + `locale/en.json`、`locale/zh.json` | 只有还要做 DSH 原生“插件详情页”时才需要；格式按 DSH 当前文档确认。awesome 收录不要求这些。 |
| 可选 | `.github/workflows/ci.yml` | 至少做 `node --check`、JSON 校验和 `npm pack --dry-run`。完整 smoke 需要本机 DSH 安装环境，不能假设 GitHub Actions 直接具备。 |

无需新增：`cordis.patch.yml` 已有；`screenshots` 不要加到 awesome 仓库的 `data/screenshots.json`。不要新增 `dependencies` 来装官方 DSH 包，官方包继续用 `peerDependencies`。

### package.json 需要补的字段形状

`<...>` 是待确认的占位符：

```json
{
  "name": "dsh-next-prompt-suggestion",
  "version": "0.1.0",
  "description": "Suggests an evidence-grounded next prompt after a completed turn, with a conversation-context fallback, as a Tab-to-accept placeholder in the DeepSeek Harness composer.",
  "license": "MIT",
  "author": "<Your Name>",
  "homepage": "https://github.com/<owner>/<repo>#readme",
  "bugs": { "url": "https://github.com/<owner>/<repo>/issues" },
  "repository": {
    "type": "git",
    "url": "git+https://github.com/<owner>/<repo>.git"
  },
  "keywords": ["deepseek-harness", "dsh-plugin", "prompt", "composer"],
  "files": [
    "index.js",
    "client.js",
    "cordis.patch.yml",
    "README.md",
    "screenshots.json",
    "assets",
    "docs"
  ],
  "dsh": {
    "bundle": { "patch": "./cordis.patch.yml" },
    "client": { "platform": "web", "immediately": true, "inject": ["..."] }
  }
}
```

- 保持 `type: "module"`、`exports`、peerDependencies、`engines` 现状；`test` 是否进 npm 包可再决定。
- 上例的 `dsh.client.inject` 是省略写法，实际保留现在的三个 UI 包。
- 若发布 scoped 包（例如 `@<owner>/dsh-next-prompt-suggestion`），公开包的 `npm publish` 需要 `publishConfig: { "access": "public" }`；YAML 文件名和 `name` 仍按 GitHub 仓库写，不按 npm 包名写。

## 4. 发布前收尾检查

已完成：

- [x] `debug` 默认设为 `false`，默认不写 info 级诊断日志；Host/Client 测试仍通过。
- [x] README 面向公开用户重写，补了证据规则、截图、配置、隐私、诊断和手动验收；CHANGELOG、LICENSE、screenshots.json、docs 已具备。
- [x] 实现“有依据的下一步”差异点及无依据时的对话上下文回退（详见第 5 节）。
- [x] `npm test` 通过（`SMOKE_OK`、`CLIENT_SMOKE_OK`），`npm pack --dry-run` 通过。
- [x] 新增 `.gitignore`（忽略 node_modules、.DS_Store、*.tgz、npm-debug.log*）。
- [x] 公开包名定为 `dsh-next-prompt-suggestion`，已同步 bundle 注册、ModuleLoader id、README、测试断言与投稿草稿；`repository`/`homepage`/`bugs`/`author`/`keywords` 已补齐。
- [x] 初始化 Git 仓库并创建公开 GitHub 仓库 <https://github.com/Billshimmer/dsh-next-prompt-suggestion>。
- [x] 18 个文件已通过 GitHub 网页上传同步；仓库内容与本地 `git ls-files -s` 校验一致（2026-12-17）；本机未配置 GitHub 推送凭据。

等待素材后处理：

- [x] 用两张真实 DSH 截图展示“依据型建议”和“上下文回退建议”（`evidence-preview.png` / `context-preview.png`），README、`SCREENSHOTS.md` 与 `screenshots.json` 已同步，旧示意图与 `source.html` 已删除。
- [ ] 可选图标 `assets/icon-180.png`；不阻塞投稿。
- [x] 添加 `dsh-plugin` topic（2026-12-17 已设置）；仓库需创建满 1 天后再提交市场 PR。

已确定不做：暂不发布 npm，因此不需要 npm 登录或 registry 验证。

## 5. 已选定的差异点：有依据的下一步

调研时看到的现有插件，多把“预测下一句 + Tab 采纳”作为主能力：

- [studyzy/dsh-suggest-prompt](https://github.com/studyzy/dsh-suggest-prompt)：轮次结束后辅助 LLM → 持久化建议/投影 → 输入框幽灵占位文字 → Tab 采纳；投影保留旧会话的最终建议。
- [GoldenLoaf24h/dsh-prompt-suggestion](https://github.com/GoldenLoaf24h/dsh-prompt-suggestion)：同样有 ghost text、Tab、缓存不重复调用，且“会话早于插件安装或缓存缺失时补一次真实调用”。
- [Linsongrong/dsh-prompt-suggest](https://github.com/Linsongrong/dsh-prompt-suggest)、[Tleon-H/dsh-next-prompt](https://github.com/Tleon-H/dsh-next-prompt)、[dsh-plugin-collection/dsh-suggest-ghost](https://github.com/dsh-plugin-collection/dsh-suggest-ghost)、[WuweiRE/dsh-composer-suggest](https://github.com/WuweiRE/dsh-composer-suggest) 也都覆盖相近的下一句预测 + Tab 采纳。

因此没有继续用泛化的“预测下一句”当卖点，而是按用户确认的方向实现了 **“有依据的下一步”**：

1. 优先在正常完成的轮次里从三类可验证锚点中选一个：**未解决的失败工具结果（优先）→ 未完成的 todo → 助手明确提出的确认问题**。命中时用证据提示词；找不到时回退到对话上下文预测，仍然调用模型但不附带虚构锚点。
2. 证据锚点模式下，模型必须返回 `ANCHOR: E1` / `PROMPT: ...`；锚点缺失、错配或没有 `PROMPT` 时整次结果丢弃。无依据的上下文回退只接收单行 `PROMPT`（sanitize 后使用）。记录中保存 `evidence: { kind, label, sourceSeq }`。
3. placeholder 旁显示简短的“依据 · …”或“参考 · 基于对话上下文”标签；按 Tab 仍只把建议正文填成草稿，不自动发送。
4. 旧会话仍支持 `session/end-seed` 与 `session.ensure` 按需补生成，并按轮次去重。

投稿描述只按上述实际行为陈述，不宣称“首个”或“唯一”；提交前应再检查一遍市场里有无相同实现（人工评审仍可能判断被现有条目覆盖）。

## 6. 接下来的发布步骤

1. 公开身份已同步：公开包名 `dsh-next-prompt-suggestion` 与仓库 `Billshimmer/dsh-next-prompt-suggestion`。
2. 用户提供真实截图路径后，按 `SCREENSHOTS.md` 替换两张图，更新 README 说明（删掉示意图声明），再跑一次 `npm test` 和 `npm pack --dry-run --json`。
3. 在插件目录 `git init`、提交、创建公开 GitHub 仓库并同步文件（本轮通过 GitHub 网页上传），添加 `dsh-plugin` topic；等待仓库创建满 1 天。
4. Fork/clone awesome-dsh-plugin，把填好的 `docs/awesome-dsh-plugin.draft.yml` 复制为 `data/plugins/<owner>__<repo>.yml`；用 `npm ci && node scripts/generate-readme.mjs` 预览校验，只提交这一个新增文件。
5. 按 PR 模板提 PR；仓库不到 1 天时 CI 会自动挡住，等待重跑，不要为了重跑推空提交，也不要手改生成的 README。

## 7. 当前剩余事项

- 真实界面截图路径（先按 [SCREENSHOTS.md](SCREENSHOTS.md) 拍摄/准备）。
- 向 awesome-dsh-plugin 提投稿 PR 前，等待仓库创建满 1 天（机器时钟：2026-12-17）。
