# Changelog

本项目的版本记录遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/) 的组织方式。

## [0.1.0] - 未发布

### Added

- “有依据的下一步”：优先从三种可验证依据中选一个锚点——未解决的失败工具结果（优先）、未完成的 todo、助手明确提出的确认问题；命中后按锚点协议生成建议。没有命中依据时回退到“基于对话上下文”的普通下一步预测，不再跳过。
- 证据锚点模式下，模型必须按 `ANCHOR: E1` / `PROMPT: ...` 两行格式返回并通过锚点校验，否则整次结果丢弃；无依据的上下文回退不需要 `ANCHOR`，只 sanitize 单行 `PROMPT`。`ignorable` 记录保存 `evidence: { kind, label, sourceSeq }`，界面在建议文本旁展示“依据”或“参考”标签，按 Tab 仍只填入建议正文。
- 任务正常完成后预测下一条提示词，在输入框中以 placeholder 形式展示；按 Tab 采纳为可编辑草稿，不会自动发送。
- 通过当前会话的模型路由生成建议，使用可配置的上下文条数与字符上限。
- 建议以 `ignorable` 插件记录保存到会话日志，并通过 `nextPromptSuggestion` projection 恢复显示，不进入模型对话上下文。
- 打开旧会话时按需补生成，补生成前检查尾部完成轮次、已有建议与进行中的生成，避免重复调用模型或重复写入。
- `enabled`、`backfillOnOpen`、生成预算、超时和字符上限等配置项。
- 可选的阶段诊断日志：开启 `debug` 后记录调度、模型生成、projection 与 Client 显示条件。
- 两张真实 DSH 界面截图（有依据的下一步、基于上下文的参考建议）及 `screenshots.json`，以及 Host / Client 冒烟测试。

### Changed

- projection 的 `stateVersion` 升到 2，只接受带有有效 `evidence` 元数据的记录；旧的无依据建议会被忽略，不阻塞旧会话按证据补生成。
- 模型提示词从“猜下一句”改为优先“只依据给定锚点直接推进下一步”，并新增 anchor 校验阶段与 `evidence.found` / `evidence.none` / `evidence.fallback` / `suggestion.evidence.invalid` 等诊断阶段；无锚点轮次改用独立上下文预测提示词。
- `debug` 默认值改为 `false`；默认不写 info 级 Host 诊断日志，warn/error 仍会记录。检查问题时再显式开启。
- Client 不再把 info 级诊断输出到浏览器控制台；warn 级别提示保留。
- 重写 README，补充安装、使用、配置、隐私、排查和测试说明。
- README 截图区改用真实 DSH 界面截图，分别展示有依据的建议与上下文回退建议；删除 HTML 示意图。
- 添加 MIT `LICENSE`，并在 `package.json` 中声明 `license` 与需要发布的文件。
