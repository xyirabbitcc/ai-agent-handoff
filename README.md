# DiffCarry · AI Task Handoff

**Switch agents without explaining the task again.** Carry the original goal, the latest correction and evidence from your working tree into a fresh conversation.

[Try Gemini CLI → Cursor](https://xyirabbitcc.github.io/claude-codex-task-handoff/?from=gemini&to=cursor&lang=en) · [Try ChatGPT → Codex](https://xyirabbitcc.github.io/claude-codex-task-handoff/?from=chatgpt&to=codex&lang=en) · [Claude Code → Codex](https://xyirabbitcc.github.io/claude-codex-task-handoff/?from=claude&to=codex&lang=en) · [中文](README.zh-CN.md) · [Offline HTML](https://github.com/xyirabbitcc/claude-codex-task-handoff/raw/refs/heads/main/docs/index.html) · [MIT](LICENSE)

> “Only retry network failures. Never retry a cancelled upload or an HTTP 4xx.”

You start a fix in Gemini CLI. You change your mind about retries. The cancellation test still fails. Now you want Codex to pick it up. In the same project, run

```sh
npx github:xyirabbitcc/claude-codex-task-handoff to codex --from gemini
```

Review the exact text first. Type `yes` to open the installed CLI. For Cursor, Windsurf or another chat, use `--copy` and paste it yourself. Preparing a handoff runs locally without a model call or API key.

[![DiffCarry showing a Gemini CLI to Cursor handoff, source references and a failed upload test](assets/preview.png)](https://xyirabbitcc.github.io/claude-codex-task-handoff/?from=gemini&to=cursor&lang=en)

## What can I transfer?

| Source | Read a file | Discover in current project | Start a new CLI chat |
| --- | --- | --- | --- |
| Claude Code, Codex | JSONL | Yes | Yes |
| Gemini CLI | JSON / JSONL | JSONL | Yes |
| GitHub Copilot CLI | `events.jsonl` | Yes | Yes |
| OpenCode | Session export JSON | — | Yes |
| ChatGPT | JSON with `mapping` and `current_node` | — | Paste |
| Cursor, Windsurf, other tools | Role-labelled text or a role/content message export | — | Paste |

For any destination that accepts text, choose **Markdown**. A single task description works too. Use **Paste text** and tick the single-request option, or pass `--from text`. Direct launch requires the corresponding CLI on PATH and your own login. DiffCarry starts a new conversation. It leaves native session stores alone and does not transfer your code or credentials.

## Try the merge in 30 seconds

Open the [viewer](https://xyirabbitcc.github.io/claude-codex-task-handoff/), drop multiple files and put them in order. Select just the requests you need, check the source references and copy the prompt. The JSON tab exports a reusable [handoff packet](handoff.schema.json). The viewer also opens offline as a single [HTML file](docs/index.html). The demo link only carries example names and language.

Or use Node.js 20+ with the synthetic fixtures. There are no runtime npm dependencies.

```sh
git clone https://github.com/xyirabbitcc/claude-codex-task-handoff.git
cd claude-codex-task-handoff
node bin/diffcarry.mjs preview --file examples/messages.json --file examples/transcript.txt --to cursor --explain
```

The first chat ends where the second begins. The five user turns become four. You keep the cancellation bug and the later request for an offline test. The original assistant's outdated status drops out. `--explain` prints source positions and selection reasons to stderr, leaving stdout ready for piping.

Run `npm link` in the clone for the `diffcarry` command, then switch to your project. The original Claude Code ↔ Codex shortcuts and v0.1 checkpoints still work.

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

| Goal | Flags |
| --- | --- |
| Choose a session | `--session <unique-id-prefix>` or `--latest` by file modification time |
| Pipe a chat from another tool | `--file -` for stdin, repeat `--file` oldest first |
| Set the next step | `--next "Fix cancellation first. Leave changes uncommitted."` |
| Control the prompt | `--lang zh`, `--budget 4000`, `--no-notes`, `--no-checks`, `--no-git` |
| Bring a chat without a project path into this Git project | `--attach-here` after checking the directory |
| Review without launching | `--print`, `--copy`, `--json` or `--html ../review.local.html` |

## What survives a handoff?

1. **The active conversation.** Replay supported Gemini edits and rewinds, follow the selected ChatGPT branch and ignore recognized system, reasoning and raw tool result fields.
2. **Your corrections.** Merge only the exact overlap between adjacent histories. Repetitions inside one session stay. An extractive budget gives the latest user turn, original goal and optional next step priority. Remaining slots favor likely constraints. Every excerpt points to a source record.
3. **Current evidence.** Only the last session supplies assistant notes, edit targets and logged checks. The CLI can add a fresh Git snapshot. A tool reporting success alone cannot prove a test passed. Notes are unverified.
4. **A clean return trip.** Re-import a DiffCarry packet or marked Markdown to recover its selected user requests. Historical snapshots, check results and nested notes stay behind.

See [format support, the JavaScript API and limitations](FORMATS.md) for exact input shapes and [synthetic examples](examples/). The bodies of handoffs are ordinary Markdown. An external tool can produce a simple role/content array without implementing a vendor adapter.

## Catch a stale handoff

Even when `git status` looks identical, the contents of a modified file may have changed.

```sh
diffcarry save ../upload.carry.json --from gemini --to codex --latest
diffcarry check ../upload.carry.json
diffcarry resume ../upload.carry.json
```

If a covered file, branch, HEAD or index changed, `check` and `resume` report the difference and exit with status 2. Generate a new handoff from the current project. A private checkpoint contains a prompt and fingerprints. It cannot undo changes.

## Privacy and limits

- Review every prompt. Pattern-based masking can miss sensitive text and filenames. Treat imported conversations as untrusted. The private HTML report can contain enabled categories outside the current character budget. Keep checkpoints, reports and exports out of version control.
- A matching native project can include Git state. An unbound chat defaults to text only. For an export from another project, pass `--no-git`. The viewer cannot inspect your worktree.
- Direct launch requires an interactive terminal and confirmation. The prompt is passed as a process argument without a shell. It may appear in process listings. The target CLI can send it to its provider. Clipboard managers may also keep copies.
- Version-specific formats may change. The tests use synthetic fixtures, including negative cases, and exercise the handoff format independently of live provider accounts.

## Development

```sh
node --test
node scripts/build.mjs
git diff --exit-code -- docs/index.html
```

[Contributing](CONTRIBUTING.md) · [Report an unsupported export with a synthetic sample](https://github.com/xyirabbitcc/claude-codex-task-handoff/issues/new)
