# 截图说明

`screenshots.json` 当前列出的两张截图来自真实 DSH 输入框界面，均为建议尚待 Tab 采纳的 **placeholder** 状态。截图顺序与下表一致。

| 顺序 | 文件 | 画面 |
| --- | --- | --- |
| 1 | `docs/screenshots/evidence-preview.png` | 命中未完成 todo 的“依据”型建议：显示 `依据 · 待办未完成…` 标签、建议文字和 `Tab 采纳` 提示。 |
| 2 | `docs/screenshots/context-preview.png` | 没有可验证依据时的“参考”型建议：显示 `参考 · 基于对话…` 标签、建议文字和 `Tab 采纳` 提示。 |

- 原始截图由用户在真实 DSH 界面截取：`/Users/bashui/Downloads/screenshot-20261217-192618.png`（evidence）与 `/Users/bashui/Downloads/screenshot-20261217-192627.png`（context）。
- 两张图都展示建议显示（placeholder）状态，**不是**按 Tab 采纳后的状态。
- 投稿前请确认截图中的对话片段可以公开。

## 如需补拍“按 Tab 采纳”后的状态

当前没有按 Tab 后的真实截图。若要补齐，请保持同一会话、同一窗口宽度和滚动位置：

1. 确认空输入框已聚焦，placeholder 建议和 `Tab 采纳` 已出现。
2. 只按一次 **Tab**，不要按 Enter，也不要点击发送。
3. 确认建议文字变成可编辑草稿、插入光标可见、`Tab 采纳` 提示消失，并且对话中没有新增用户消息。
4. 将截图保存为 `docs/screenshots/accepted-preview.png`，把该路径加入 `screenshots.json`（数组顺序即展示顺序），并在 README 截图区补充这一状态。

其他要求：保持 100% 页面缩放；截图中不要出现开发者工具、终端、日志面板或调试开关；使用可公开的演示对话。
