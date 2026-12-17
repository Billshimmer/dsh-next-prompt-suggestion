# 真实截图清单

`screenshots.json` 当前指向的两张图还是 HTML 渲染的界面示意图。投稿前请用真实 DSH 界面的截图**原地替换**下面两个文件；不需要修改 `screenshots.json`。

| 顺序 | 文件 | 拍什么界面 | 对应 README 说明 |
| --- | --- | --- | --- |
| 1（必须） | `docs/screenshots/placeholder-preview.png` | 空输入框里出现下一句提示词，右侧带 `Tab 采纳` | 建议显示（placeholder） |
| 2（必须） | `docs/screenshots/accepted-preview.png` | 按 Tab 后，同一句话变成可编辑草稿，尚未发送 | 按 Tab 后（可编辑草稿） |

## 拍摄前准备

1. 确认插件已启用、DSH 页面已刷新；确认包名和仓库地址的内容不会出现在截图里（本截图不需要露出这些信息）。
2. 使用一个可以公开的演示会话：发一轮普通消息，等任务正常完成。不要使用含个人信息、内部地址、密钥或真实业务内容的对话。
3. 保持 100% 页面缩放；窗口大小建议与现有示意图一致，约 1440×900 逻辑像素（Retina 截图为 2880×1800），16:10。
4. 截图中不要出现开发者工具、终端、日志面板、调试开关或“界面示意图”字样。

## 第 1 张：建议已出现

1. 等回复结束，确认会话空闲；确保输入框为空并且已聚焦。
2. 等待下一句提示词出现（默认预算约 45 秒）。这时输入框里应该有建议文字，右侧有 `Tab 采纳`。
3. 截取完整的 DSH 窗口：上方保留能看出“上一轮已经结束”的对话，下方保留完整输入框和建议文字。
4. 不要把光标移到输入框之外，也不要先输入或发送任何内容。

画面必须能看出：

- 上方是一轮已完成的普通对话，而不是正在生成的状态；
- 底部输入框是空的、聚焦的；
- 建议文字以 placeholder 样式显示，并带有 `Tab 采纳` 提示；
- 没有已经填入输入框的草稿，也没有新发出的用户消息。

## 第 2 张：按 Tab 采纳

1. 紧接着第 1 张，保持同一会话、同一窗口宽度和同一滚动位置。
2. 只按一次 **Tab**，不要按 Enter，也不要点击发送。
3. 确认建议从 placeholder 变成真正的可编辑草稿（能看到插入光标），并且 `Tab 采纳` 提示消失。
4. 截取同一区域。

画面必须能看出：

- 第 1 张中的建议文字现在位于输入框内，成为可编辑的文本；
- 原来的 placeholder 和 `Tab 采纳` 点击提示已经消失；
- 消息仍在输入框里，对话中没有新增一条用户消息（没有自动发送）。

截完第 2 张后可以清空草稿。

## 可选第 3 张：旧会话按需补生成

如果希望展示“打开旧会话时补生成”的差异点，可以再截一张：

- 保存为 `docs/screenshots/backfill-preview.png`；
- 打开一个此前没有保存过建议的、最后是正常完成轮次的旧会话，切换后聚焦空输入框，等待补生成出现，再按第 1 张的要求截图；
- 保存后把 `docs/screenshots/backfill-preview.png` 加到 `screenshots.json` 数组末尾，再检查路径存在：

```json
[
  "docs/screenshots/placeholder-preview.png",
  "docs/screenshots/accepted-preview.png",
  "docs/screenshots/backfill-preview.png"
]
```

这张主要证明“旧会话也能出现建议”；单看截图不能证明它此前没有建议，如果拿不准就不要强行加，前两张已经覆盖核心体验。

## 保存与核对

- macOS：按 `⌘⇧4` 后按空格，选取 DSH 窗口即可得到带窗口阴影的截图；默认保存到桌面。
- 也可以用系统“截屏”工具，但不要用 Chrome 开发者工具截图替代真实窗口。
- 将文件保存为 PNG，覆盖：
  - `docs/screenshots/placeholder-preview.png`
  - `docs/screenshots/accepted-preview.png`
- 保存后确认 `screenshots.json` 里的相对路径仍存在，且没有超出插件目录。
- 两张真实截图到位后：
  - 删除 README 顶部“以上是用 HTML 渲染的界面示意图”的说明；
  - 把截图 alt/标题里的“效果示意”改为真实截图说明；
  - 如果不再需要，删除 `docs/screenshots/source.html`，避免误用旧示意图。

## 关于 YAML 投稿草稿

投稿 YAML 在 [`awesome-dsh-plugin.draft.yml`](awesome-dsh-plugin.draft.yml)。已填入仓库地址：

```yaml
url: https://github.com/Billshimmer/dsh-next-prompt-suggestion
name: Billshimmer/dsh-next-prompt-suggestion
```

注意：投稿条目的 `name` 是 `owner/repo` 链接文字，**不是 npm 包名**；不要向该 YAML 添加 `npm:` 字段（会被校验拒绝）。公开包名已定为 `dsh-next-prompt-suggestion`，并已同步 `package.json`、`cordis.patch.yml` 和 `client.js` 中的 ModuleLoader `id`。投稿文件名应为 `data/plugins/Billshimmer__dsh-next-prompt-suggestion.yml`。
