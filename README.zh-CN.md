# DiffCarry · AI 任务交接

**换个助手，接着做。** 把几段对话里的目标、后续更正、文件改动和检查记录整理成一份可审阅的交接单，带到新的对话里。

[体验 Gemini CLI → Cursor](https://xyirabbitcc.github.io/claude-codex-task-handoff/?from=gemini&to=cursor&lang=zh) · [体验 ChatGPT → Codex](https://xyirabbitcc.github.io/claude-codex-task-handoff/?from=chatgpt&to=codex&lang=zh) · [Claude Code → Codex](https://xyirabbitcc.github.io/claude-codex-task-handoff/?from=claude&to=codex&lang=zh) · [English](README.md) · [下载离线版](https://github.com/xyirabbitcc/claude-codex-task-handoff/raw/refs/heads/main/docs/index.html) · [MIT](LICENSE)

> “只重试网络故障。主动取消和 HTTP 4xx 都不要重试。”

比如你在 Gemini CLI 里修文件上传，中途改了重试规则，取消上传的测试还没过。想换 Codex 接着改，在当前项目运行下面这条命令。

```sh
npx github:xyirabbitcc/claude-codex-task-handoff to codex --from gemini --lang zh
```

你会先看到交接全文。确认后输入 `yes` 才会启动目标命令行。想交给 Cursor 或网页聊天工具，可以用 `--copy` 复制后粘贴。生成交接内容都在本地完成，无需调用模型。

[![从 Gemini CLI 交给 Cursor 的中文示例，包含原始记录位置、修改文件与失败检查](assets/preview-zh.png)](https://xyirabbitcc.github.io/claude-codex-task-handoff/?from=gemini&to=cursor&lang=zh)

## 哪些工具能接？

| 工具 | 读取方式 | 自动查找当前项目 | 交给它时 |
| --- | --- | --- | --- |
| Claude Code、Codex | JSONL | 支持 | 可启动 CLI |
| Gemini CLI | JSON 或 JSONL | 支持 JSONL | 可启动 CLI |
| GitHub Copilot CLI | `events.jsonl` | 支持 | 可启动 CLI |
| OpenCode | 会话导出 JSON | 手动导入 | 可启动 CLI |
| ChatGPT | 含 `mapping` 和 `current_node` 的 JSON | 手动导入 | 手动粘贴 |
| Cursor、Windsurf 及其他助手 | 带角色的文本、通用消息 JSON | 手动导入 | 手动粘贴 |

目标选择 **Markdown**，就可以交给任何能接收文本的助手。没有会话文件也可以直接粘贴任务说明，勾选“将全部内容作为一条用户要求”。命令行对应 `--from text`。

## 试试把两段对话接起来

打开[在线演示](https://xyirabbitcc.github.io/claude-codex-task-handoff/?lang=zh)，拖入多份会话，调整先后顺序。筛选要带走的要求，检查每条的来源，再复制或下载。JSON 标签页能导出[结构化交接包](handoff.schema.json)，下次可以继续导入。也可以把 [HTML 文件](docs/index.html) 存到本地断网使用。分享示例链接只带示例方向和语言。

命令行需要 Node.js 20 或以上，运行时没有第三方 npm 依赖。下面这个例子只会读仓库中的虚构数据。

```sh
git clone https://github.com/xyirabbitcc/claude-codex-task-handoff.git
cd claude-codex-task-handoff
node bin/diffcarry.mjs preview --file examples/messages.json --file examples/transcript.txt --to cursor --lang zh --explain
```

第一段最后一句和第二段第一句相同。合并后，五条要求变成四条。你会看到“先修复取消上传的竞态”和后来追加的“离线取消也要测”。旧助手的过期结论会被移除。`--explain` 把选取理由和记录位置写到标准错误流，正文可以直接交给下一个程序。

在仓库里运行 `npm link`，再进入自己的项目。旧的 `diffcarry` 命令和 v0.1 检查点仍可用。

```sh
diffcarry formats
diffcarry list
diffcarry to codex                            # Claude Code → Codex
diffcarry to claude --latest                  # Codex → Claude Code
diffcarry to gemini --from copilot
diffcarry to cursor --file chat.json --copy
diffcarry preview --file history.json --conversation 2 --to opencode --json > ../handoff.json
diffcarry preview --file ../handoff.json --to windsurf --no-notes
```

| 想做什么 | 参数 |
| --- | --- |
| 指定会话 | `--session <唯一前缀>`，或用 `--latest` 按文件修改时间选最新 |
| 接收管道输入或多份会话 | `--file -` 读标准输入，多个 `--file` 按从早到晚排列 |
| 增加最后一步 | `--next "先修取消逻辑，暂时别提交。"` |
| 控制语言、长度和内容 | `--lang zh`、`--budget 4000`、`--no-notes`、`--no-checks`、`--no-git` |
| 给没有项目路径的聊天记录附上当前 Git 状态 | 确认目录后使用 `--attach-here` |
| 只看结果或导出 | `--print`、`--copy`、`--json` 或 `--html ../review.local.html` |

## 交接时，哪些信息会留下？

1. **有效对话。** 先处理支持的 Gemini 撤回与修改，ChatGPT 按当前节点回溯。跳过能识别的系统指令、隐藏推理和工具输出正文。
2. **你改过的要求。** 合并相邻记录时只去掉首尾完全相同的连续要求，保留会话内部的重复。长度有限时，优先给原始目标、最近一次要求和你追加的下一步留空间，再选可能的约束。原文按时间排序，可追溯到具体记录。
3. **当前证据。** 助手说明、编辑路径和历史检查只取最后一段。命令行可另附当前 Git 快照。工具正常结束不能证明测试通过，助手的说法也需要重新核实。
4. **再次交接。** 导入 DiffCarry 生成的 JSON 或带标记的 Markdown，只取已选的用户要求。旧 Git 状态、旧检查和助手说明不会反复叠加。

具体格式和 JavaScript 接口见 [FORMATS.md](FORMATS.md)。要接入自己的工具，只需输出一个 `role/content` 消息数组即可。

## 避免拿着过期进度接着改

文件名和 `git status` 没有变化，文件内容也可能已被改过。可以在离开时保存检查点，回来再核对。

```sh
diffcarry save ../upload.carry.json --from gemini --to codex --latest
diffcarry check ../upload.carry.json
diffcarry resume ../upload.carry.json
```

受检查的文件、分支、HEAD 或暂存区有变动时，`check` 和 `resume` 会列出差异并以状态码 2 退出。此时应重新生成交接单。检查点包含提示词和指纹，无法还原文件。

## 隐私与边界

- 发送前检查正文。规则脱敏可能漏掉私密文字和文件名。私有 HTML 报告可能包含超出当前预览长度的已启用内容。检查点、导出和报告请保存在版本库外。
- 没有项目路径的聊天默认不附带 Git。已知来自其他项目的会话需要 `--no-git`。网页无法自行读取工作区。
- 自动启动需要对应 CLI 已安装、可在 PATH 找到、完成登录，并且终端可交互。提示词以进程参数传入，可能被本机进程列表看到。目标助手可能将内容发给其服务商，剪贴板管理器也可能保留副本。
- 交接会开启新对话，原会话保留在各自工具中。它不会迁移原生线程、登录信息或代码文件。不同客户端版本的导出结构会变化，仓库用虚构样例验证解析逻辑。

## 参与开发

```sh
node --test
node scripts/build.mjs
git diff --exit-code -- docs/index.html
```

[贡献指南](CONTRIBUTING.md) · [用虚构样例反馈不支持的格式](https://github.com/xyirabbitcc/claude-codex-task-handoff/issues/new)
