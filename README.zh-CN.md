# Claude Code ↔ Codex 任务交接

**换个编程助手，接着上次的任务做，不用重新讲需求。**

[试用 Claude Code → Codex](https://xyirabbitcc.github.io/claude-codex-task-handoff/?from=claude&lang=zh) · [试用 Codex → Claude Code](https://xyirabbitcc.github.io/claude-codex-task-handoff/?from=codex&lang=zh) · [English](README.md) · [下载离线页面](https://github.com/xyirabbitcc/claude-codex-task-handoff/raw/refs/heads/main/docs/index.html) · [MIT 协议](LICENSE)

> “改在服务端处理。复用现有订单 ID，不要引入新依赖。”

Claude Code 正在修复重复扣款，刚收到这条更正，并发测试还没过。换到 Codex 时，在原项目目录运行下面这条命令，先检查它会收到的需求、文件改动和测试记录。

```sh
npx github:xyirabbitcc/claude-codex-task-handoff to codex --lang zh
```

从 Codex 交给 Claude Code，换成 `to claude`。生成交接材料时不调用模型，也不需要 API Key。

[![任务交接页展示需求更正、Git 文件状态和失败的测试记录](assets/preview-zh.png)](https://xyirabbitcc.github.io/claude-codex-task-handoff/?from=claude&lang=zh)

## 不想装工具时

打开[交接页面](https://xyirabbitcc.github.io/claude-codex-task-handoff/?from=claude&lang=zh)，点击「切换示例」体验两个方向。也可以把 [docs/index.html](docs/index.html) 保存到电脑，断网后双击打开。「复制示例链接」仅分享内置示例的方向和语言，不含你输入的内容。

1. 拖入一个会话文件。Codex 通常在 `~/.codex/sessions/年/月/日/`，Claude Code 通常在 `~/.claude/projects/项目目录/`。macOS 选择文件时按 `⌘⇧G` 可以输入路径。
2. 点击「筛选」，移除不相关的用户消息。按需保留文件路径、检查记录和助手说明，补上下一步。
3. 查看 Markdown，确认没有敏感内容，复制到接手助手的新对话里。

浏览器只读取你选择的文件，不上传会话。要带上此刻的 Git 工作区状态，请使用命令行。

## 用命令行交接

终端命令仍然是 `diffcarry`。已有脚本、保存的交接记录和旧版提示词都能继续使用。

准备 Node.js 20 或更高版本。工作区检查需要 Git，直接启动助手需要安装并登录对应 CLI。

```sh
git clone https://github.com/xyirabbitcc/claude-codex-task-handoff.git
cd claude-codex-task-handoff
node bin/diffcarry.mjs demo --lang zh
npm link
```

先暂停正在修改文件的助手，回到**原项目目录**，按需运行下面任意一条命令。

```sh
diffcarry list
diffcarry to codex --lang zh
diffcarry to claude --latest --lang zh
diffcarry preview --from claude --latest --no-notes --lang zh
diffcarry to codex --copy --lang zh --next "先修并发问题，保持 API 不变。"
diffcarry preview --html ../review.local.html --lang zh
```

同一项目有多个会话时可以选编号，也可以指定 `--session 唯一ID前缀`。`--latest` 按文件修改时间选最新会话。终端会展示完整交接提示词，输入 `yes` 才会启动接手的 CLI。非交互环境只输出文本。

| 想要的效果 | 参数 |
| --- | --- |
| 导入其他目录的会话，跳过工作区检查 | `preview --file path/to/session.jsonl --no-git` |
| 只保留用户要求 | `--no-notes --no-checks --no-git` |
| 限制提示词长度 | `--budget 4000`，默认 6000，可选 1800–24000 |
| 复制给桌面应用 | `--copy` |
| 只打印，暂不启动 | `--print` |

## 避免交接过期

即使 `git status` 的文件列表没变，同一个文件也可能被改过第二次。离开前保存一份交接记录，回来后再核对。

```sh
diffcarry save ../checkout.carry.json --from claude --latest --lang zh
diffcarry check ../checkout.carry.json
diffcarry resume ../checkout.carry.json
```

遇到分支、HEAD、暂存区或检查范围内的文件变化时，`check` 和 `resume` 会列出差异，以状态码 2 退出。重新生成交接记录再继续。记录里只有提示词和用于比对的摘要，无法还原代码。

## 适用范围

- 工具优先保留最初目标、最近要求和更正，按时间排列原话。过长的内容会节选。助手的陈述会标注为待核实。工具调用成功也需要重新确认测试结果。往返交接时，工具会从识别到的旧交接中提取用户要求，避免重复带入旧快照。
- 接手时会打开**新对话**，原会话文件保持不变。工具无法迁移原生线程 ID、复制跨机器代码或恢复已消失的历史。仅支持可读取的本地 JSONL。云端会话、其他存储格式、已压缩或分叉的对话可能无法完整读取。浏览器单文件上限 32 MiB，命令行 256 MiB。
- 命令行支持 `CODEX_HOME` 和 `CLAUDE_CONFIG_DIR`。它会检查本地会话头部，匹配当前项目。默认不把原始工具输出、系统指令或推理记录放进正文。自动遮盖无法保证识别所有敏感信息。**复制或发送前请亲自检查。**
- HTML 报告会包含启用类别的历史节选，可能超出字数上限显示的内容。请把报告和交接记录保存在仓库之外。直接启动助手时，提示词可能出现在进程参数里，并按目标助手的配置发送给服务提供商。剪贴板软件也可能保留复制记录。
- Git 检查会跳过被忽略和名称疑似敏感的路径。单文件超过 8 MiB、超出 48 MiB 总读取预算的文件和目录只核对元数据，不递归检查子模块。检查结果仅代表当时的状态。

## 开发

```sh
node --test
node scripts/build.mjs
git diff --exit-code -- docs/index.html
```

无需安装第三方运行时依赖。修改 `src/` 或 `web/` 后重新生成单文件页面。提交问题或测试时只使用虚构会话，详见 [CONTRIBUTING.md](CONTRIBUTING.md)。
