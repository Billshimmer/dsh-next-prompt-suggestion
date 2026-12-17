# Next Prompt Suggestion

为 DeepSeek Harness 的输入框预测下一步提示词：优先给出能推进明确依据的建议，没有依据时也会基于对话上下文给出参考建议。

一轮任务正常完成后，插件会先从会话日志里找一条**可验证的继续工作依据**：未解决的失败工具结果、未完成的 todo，或助手明确提出的确认问题。找到后用当前会话的模型路由生成“有依据的下一步”；找不到时仍会用该会话的对话上下文生成一条参考建议。建议以 placeholder 的形式显示在空输入框里；按 **Tab** 接受后变成可编辑的真实草稿，不会自动发送。

| 有依据的下一步（真实 DSH 截图） | 基于上下文的参考建议（真实 DSH 截图） |
| --- | --- |
| ![有依据的下一步：显示“依据 · 待办未完成”标签和建议 placeholder](docs/screenshots/evidence-preview.png) | ![基于上下文的参考建议：显示“参考 · 基于对话”标签和建议 placeholder](docs/screenshots/context-preview.png) |

两张均为真实 DSH 界面截图，展示建议的 placeholder 状态：左图命中未完成 todo，右图没有可验证依据、回退到对话上下文。按 Tab 后，建议正文会变成可编辑草稿，不会自动发送。

## 功能

- 优先有依据：先找“未解决的失败工具结果”“未完成的 todo”“助手明确提出的确认问题”三种依据，命中后用模型生成下一步提示词，并显示“依据 · ...”标签。
- 只采纳模型返回的依据编号：模型必须输出 `ANCHOR: E1` 与 `PROMPT: ...`；如果 `ANCHOR` 缺失、不匹配，或没有 `PROMPT`，整次结果会被丢弃，不会显示。
- 没有命中依据时，回退到对话上下文预测，并显示“参考 · 基于对话上下文”标签；这时不再要求 `ANCHOR` 格式。
- 建议旁边会显示简短的依据标签；按下 Tab 时只把建议正文写入草稿，依据标签不会进入输入框。
- 建议只作为输入框 placeholder 显示；按 Tab 才写入草稿，不自动发送。
- 打开旧会话时按需补生成：只对日志尾部正常完成、尚无建议记录的轮次调用模型；命中证据时走有依据路径，否则走对话上下文回退。
- 同一轮已有建议、正在生成，或尾部轮次未完成时跳过，避免重复生成和重复写记录。
- 建议以 `ignorable` 插件记录保存到当前会话日志，可通过 projection 恢复，不进入模型对话上下文。
- 默认关闭 `debug`；排查问题时可以显式开启本地阶段日志。

## 环境要求

- DeepSeek Harness Web 端，`engines.dsh` 为 `^0.3.0-rc.3`。
- 本机已安装的 DSH 运行时提供 peer dependencies 中声明的 `@deepseek-ai/dsh-*` 包。

仓库：<https://github.com/Billshimmer/dsh-next-prompt-suggestion>。插件尚未发布到 npm。

## 安装

```bash
git clone https://github.com/Billshimmer/dsh-next-prompt-suggestion.git
```

1. 将仓库目录作为本地 bundle 安装到 DSH profile。
2. 启用该 bundle 中的插件条目，并确认它已启用。
3. 刷新 DSH 页面。Host 需要重新加载时，停用并重新启用 bundle，再刷新页面。

当前工作目录开发时，可通过 DSH 的 `plugin_manager` 对本目录执行 `install_bundle` 后启用；它同时提供 Host 插件与 Web 客户端。安装依赖时请保留本目录内的 `index.js`、`client.js`、`cordis.patch.yml` 与 `package.json`。

## 使用

1. 等待当前任务正常完成（`turn/end`，且结束原因为 `completed`）。
2. 保持输入框为空并聚焦。任务完成到显示建议的默认预算约为 **45.2 秒**（200 ms 调度延迟加 45 秒生成本身）；刷新页面只会恢复已生成的建议，不会重新从零计时。
3. 看到 placeholder 后按 **Tab**，建议会通过 `inputActions.setDraft(text)` 填入输入框，之后可继续编辑。
4. 开始输入、添加附件、发送消息或开始新一轮后，建议会隐藏。下一轮正常完成后会产生新的建议。

建议只在空输入框、无附件、输入阶段为 `plain`、没有 claim/queue，而且会话空闲、不是子代理、没有待提交消息时显示。`Shift+Tab`、`Command+Tab` 等带修饰键的 Tab 不会被采纳；输入法组合输入期间也不会触发采纳。

### 依据从哪来

每次只取一个证据锚点（编号固定为 `E1`），按下面的顺序取第一个命中的：

1. **未解决的失败工具结果**：最近一次 `isError` / error 的工具结果，且之后没有同名工具成功执行。依据标签会带工具名和错误摘要。
2. **未完成的 todo**：当前会话最新一次 `todo/write` 中仍是 `in_progress` 或 `pending` 的条目；优先 `in_progress`。
3. **助手明确提出的确认问题**：本轮最后一条非空助手消息，最后一段是一个明确的问句（如“你想让我先处理哪一项？”），不能只是泛泛的说明或链接。

如果三者都没有，本轮仍会调用模型，但只依据最近的对话上下文预测下一步，标签为“参考 · 基于对话上下文”。失败的工具随后被同一工具成功重跑、todo 已全部完成、助手没有提出明确问题时，不再把这些当成证据锚点，而是使用上下文回退。

### 打开旧会话

切换到旧会话时，客户端会通知 Host 检查当前会话：如果日志尾部是一轮正常完成的轮次，而且这一轮还没有建议记录，就会补生成一次；已有建议或正在生成时会跳过。这个补生成不需要先收到新的用户消息。若上一轮生成失败而没有留下记录，下次恢复会话或重新进入时仍可能重试。

### 不会生成的情况

- 轮次被中止、失败，或不是正常 `completed`。
- 在证据模式下，模型没有按 `ANCHOR` / `PROMPT` 格式返回、返回了不匹配的依据编号。
- 子代理会话，或 `enabled: false`、`backfillOnOpen: false` 时的旧会话补生成。
- 生成期间又开始了新一轮、收到了新的用户消息、会话被销毁；本次请求会取消。
- 当前会话没有可用的 `provider` / `model` 路由，或模型返回为空。

## 配置

默认配置位于 `cordis.patch.yml`，也可以在 profile 的 cordis patch 中覆盖。

```yaml
config:
  enabled: true
  debug: false
  backfillOnOpen: true
```

| 配置 | 默认值 | 范围/类型 | 说明 |
| --- | ---: | --- | --- |
| `enabled` | `true` | 布尔 | `false` 时不注册 projection、不监听事件。 |
| `debug` | `false` | 布尔 | 开启后写入 info 级诊断日志。默认关闭；warn/error 仍会记录。 |
| `backfillOnOpen` | `true` | 布尔 | 打开旧会话时，为尾部正常完成且尚无建议的轮次补生成一次。 |
| `logFile` | 空 | 文件路径 | 为空时写到 `$DSH_HOME/logs/next-prompt-suggestion.log`。 |
| `delayMs` | `200` | 0–5000 | 轮次结束到开始请求之间的延迟。 |
| `maxMessages` | `12` | 2–40 | 送给预测模型的最近消息条数。 |
| `maxCharsPerMessage` | `1600` | 120–12000 | 单条消息的截断上限（保留头尾）。 |
| `maxContextChars` | `14000` | 500–100000 | 整段对话摘录的字符上限。 |
| `maxTokens` | `1024` | 64–8192 | 预测请求的最大输出 token。 |
| `timeoutMs` | `45000` | 1000–180000 | 单次预测的超时预算；超时会中止请求。 |
| `maxSuggestionChars` | `140` | 20–600 | 最终展示的建议最大字符数。 |

## 模型调用与数据

- 每个正常完成且能取到对话摘录的轮次都会额外调用一次当前会话的模型路由；使用相同的 `provider` / `model` / `reasoningEffort`，并带有辅助请求用途标记 `next-prompt-suggestion`。这可能产生额外 token 消耗，不想使用时可将 `enabled` 设为 `false` 或停用 bundle。
- 送给模型的是最近的对话文本摘录；命中证据时还附带唯一的依据类型、标签与原文片段。没有命中证据时改用上下文预测提示词，不附带虚构锚点。条数和长度受上面的配置限制。
- 建议以 `plugin:next-prompt-suggestion/update` 的 `ignorable` 插件记录写入会话日志，记录同时带有 `evidence: { kind, label, sourceSeq }`；再通过 `nextPromptSuggestion` projection 提供给界面。它不是普通对话消息，不会作为聊天上下文发送给模型。没有有效依据元数据的旧记录会被 projection 忽略。
- `debug` 默认关闭。开启后，本地诊断日志**可能包含建议文本预览、路由名和错误栈**；日志只留在本机，不会进入会话上下文，也不发给模型。默认路径是 `$DSH_HOME/logs/next-prompt-suggestion.log`。

## 工作方式

```text
turn/end (completed)，或打开旧会话时的 session/end-seed / session.ensure
  → Host 在本轮日志里找证据：未解决失败 > 未完成 todo > 助手明确问题
  → 找到：把对话摘录与唯一证据锚点交给当前模型路由，校验 ANCHOR: E1 / PROMPT: ...
  → 没找到：记录 evidence.none，转入 evidence.fallback，仅用对话上下文生成参考建议
  → 证据模式校验失败：丢弃；通过后 sanitize 建议正文
  → appendPluginRecord(plugin:next-prompt-suggestion/update, { text, evidence })
  → session projection: nextPromptSuggestion
  → conversation.input.overlay 以 placeholder 样式显示建议与简短标签（依据 / 参考）
  → Tab → inputActions.setDraft(text)（只填建议正文）
```

Host 监听所有会话的 `session/event`（忽略子代理）；普通轮次只在 `turn/end` 的 `completed` 原因下调度。打开旧会话时，客户端在 `conversation.input.overlay` 挂载、`sessionId` 变化或输入框聚焦时发送节流的 `session.ensure`，用于覆盖“切换普通会话不一定产生 `session/end-seed`”的情况。补生成和常规生成共用同一套证据检查、调度、超时、取消与去重逻辑。

Client 注册在会话级的 `conversation.input.overlay` 槽位，渲染一个绝对定位、`pointer-events: none` 的建议层；在 `window` 捕获阶段处理 Tab，只有在建议可见且焦点位于同一个 composer 内时才接管。

## 排查“没有出现建议”

先把配置里的 `debug` 显式设为 `true`，重新启用 bundle 并刷新页面。查看 JSONL 日志：

```bash
tail -n 100 "${DSH_HOME:-$HOME/.dsh}/logs/next-prompt-suggestion.log"
```

日志每行一个 JSON，用 `stage` 判断流程停在哪一步：

| 阶段 | 说明 |
| --- | --- |
| `event.turn.end` | Host 收到了轮次结束事件及结束原因。没有这一行时，先确认 Host 插件是否加载。 |
| `schedule` / `timer.fired` / `generate.start` | 已为完成轮次排定并开始生成。 |
| `evidence.found` / `evidence.none` / `evidence.fallback` | 找到证据时记录类型、标签和来源事件；未命中时记录 `evidence.none`，随后进入 `evidence.fallback`，继续用对话上下文生成参考建议。 |
| `suggestion.evidence.invalid` | 模型返回没有通过依据锚点校验，带有 `reason`（如 `missing-anchor`、`missing-prompt`、`anchor-mismatch`）。 |
| `generate.transcript` / `generate.route` | 是否取到对话文本、是否拿到模型路由。 |
| `llm.prepare.start` / `llm.prepare.ready` / `llm.stream.end` | 模型准备、流式返回与结束原因。 |
| `generate.timeout` / `generate.failed` | 超时或生成异常，带有阶段和错误信息。 |
| `evidence.validated` / `suggestion.ready` / `record.appended` | 依据锚点校验通过、已清洗出建议并写入带 evidence 的插件记录。 |
| `projection.record.applied` / `projection.clear` | projection 已应用建议或已清空。 |
| `ensure.request` / `restore.schedule` / `restore.skipped` | 打开旧会话时的补生成通知、排定或跳过原因。 |
| `client.view.state` / `client.view.dom` | Client 侧显示条件 `canShow`、`failedConditions`，以及实际节点的尺寸和可见性。 |
| `client.tab.accept` | Tab 采纳处理已执行。 |

判读顺序：

1. 没有 `event.turn.end` / `schedule` / `generate.start`：说明生成没有触发。旧会话还要看有没有 `ensure.request` 和 `restore.skipped`；`session-not-live`、`no-completed-tail-turn`、`suggestion-exists` 等 `reason` 会说明跳过原因。
2. 有 `generate.start` 但随后出现 `evidence.none`：本轮没有命中证据，这是预期行为；继续看 `evidence.fallback` 和 `llm.stream.start`，确认已转入对话上下文回退。
3. 出现 `suggestion.evidence.invalid`：模型已返回，但没有按两行协议输出或引用了错误的锚点；本次不显示，也不会写记录。重新开启新一轮或重新打开旧会话时会再次尝试。
4. 有 `generate.start`，但停在超时或失败：说明生成已经触发。默认总预算是约 45 秒，30 秒时仍可能还在生成；查看最后的阶段和 `generate.timeout`。
5. 有 `record.appended`，但没有 `client.view.state`：Host 已生成，重点检查 projection 同步和 Client 是否加载。
6. 有 `client.view.state` 且 `failedConditions` 非空：显示条件未满足。例如 `no-suggestion-projection`、`evidence-missing`、`draft-not-empty`、`session-running`。
7. `canShow: true` 但仍看不到：看 `client.view.dom` 的挂载状态、尺寸和可见性；如果完全没有这一行，检查 overlay 是否挂载成功。

`debug` 关闭时仍会记录 warn/error，但不会留下上述 info 级阶段日志；Client 的 `session.ensure` 等功能信号不受影响。浏览器控制台只输出 warn 级提示，info 级 Client 诊断不再逐条打印。

## 本地测试

`npm test` 需要当前 DSH 环境提供的 `DSH_INSTALL_DIR`、`DSH_PROFILE_DIR` 和 `DSH_NODE_EXECUTABLE`：

```bash
npm test
```

等价的手动命令：

```bash
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" \
  --import ./test/resolve-hooks.mjs ./test/smoke.mjs
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" ./test/client-smoke.mjs
```

- `test/smoke.mjs`：使用真实的 `Session`、事件与记录，配合伪造的 LLM 和投影，覆盖证据选择与优先级（失败工具 > todo > 明确问题）、无证据时的对话上下文回退、同名工具成功解决失败、无效锚点丢弃、v1 无依据记录忽略、标签写入、常规生成、projection 回放、切轮清空、异常结束、旧会话补生成及同轮去重、Host 诊断日志和客户端诊断回传接口。
- `test/client-smoke.mjs`：伪造 `window.__ModuleLoader__`、React 与 DOM，覆盖加载器注册、`session.ensure` 上报、依据与参考标签渲染、缺少依据元数据时不显示、显示条件、`Tab → setDraft`（只填正文）、`Shift+Tab` 不采纳与诊断上报。

截图取自真实 DSH 界面，图序与画面说明见 [`docs/SCREENSHOTS.md`](docs/SCREENSHOTS.md)；`screenshots.json` 按顺序列出这些截图，供插件市场展示。

## 许可与变更记录

- [MIT License](LICENSE)
- [CHANGELOG.md](CHANGELOG.md)
