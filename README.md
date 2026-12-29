# Claude Code ↔ Codex Task Handoff

**Switch between Claude Code and Codex without explaining the task again.**

[Try Claude Code → Codex](https://xyirabbitcc.github.io/claude-codex-task-handoff/?from=claude&lang=en) · [Try Codex → Claude Code](https://xyirabbitcc.github.io/claude-codex-task-handoff/?from=codex&lang=en) · [中文说明](README.zh-CN.md) · [Download the offline viewer](https://github.com/xyirabbitcc/claude-codex-task-handoff/raw/refs/heads/main/docs/index.html) · [MIT](LICENSE)

> “Do it on the server instead. Reuse the existing order ID. No new dependencies.”

Claude Code hit a limit halfway through a checkout fix. The concurrency test still fails. Run this **inside the project** to review the correction, changed files and test history before Codex takes over.

```sh
npx github:xyirabbitcc/claude-codex-task-handoff to codex
```

To hand a Codex task back to Claude Code, use `to claude`. The tool picks a local session, quotes your requests and adds the current Git state. You review the prompt before the other CLI opens. Preparing it requires no API key.

[![Offline viewer with an example checkout bug, a later correction, two changed files and a failing check](assets/preview.png)](https://xyirabbitcc.github.io/claude-codex-task-handoff/?from=claude&lang=en)

## Try it with no setup

Open the [viewer](https://xyirabbitcc.github.io/claude-codex-task-handoff/?from=claude&lang=en) and click **Switch example** to try both directions. Drop a local `.jsonl` file, deselect unrelated turns, add a next step and copy the Markdown into a fresh chat. All parsing runs in the browser. You can also save [docs/index.html](docs/index.html) and open it offline. **Copy demo link** shares only the example direction and language. It leaves out all edits.

The browser only sees files you choose. The CLI can additionally inspect the current worktree. Both use the same parser and prompt builder.

## Use the CLI

The terminal command is still `diffcarry`. Existing scripts, saved checkpoints and prompts from earlier versions keep working.

Requires Node.js 20 or newer. Git enables worktree checks. Launching an agent requires its executable on PATH and a working login. You can always use `--copy` or `--print` instead.

```sh
git clone https://github.com/xyirabbitcc/claude-codex-task-handoff.git
cd claude-codex-task-handoff
node bin/diffcarry.mjs demo
npm link
```

Run these from **your own project**, after pausing the first agent.

```sh
diffcarry list
diffcarry to codex                               # from Claude Code
diffcarry to claude --latest                     # from Codex
diffcarry preview --from claude --latest --no-notes
diffcarry to codex --copy --next "Fix the race. Leave the API alone."
diffcarry preview --html ../review.local.html
```

When several sessions match, choose a number or pass `--session <unique-id-prefix>`. `--latest` explicitly selects by file modification time. A non-interactive terminal only prints the handoff. In an interactive terminal, type `yes` after review to launch the target with the displayed prompt.

| Task | Option |
| --- | --- |
| Pick an exported conversation from another project | `preview --file path/to/session.jsonl --no-git` |
| Focus on the user's words | `--no-notes --no-checks --no-git` |
| Set a character limit | `--budget 4000`, default 6000, range 1800–24000 |
| Use Chinese headings and guidance | `--lang zh` |
| Save an interactive report outside the project | `preview --html ../review.local.html` |

## Catch a stale handoff

Even when `git status` looks identical, the contents of an already modified file may have changed. Save a checkpoint before leaving work and check it before resuming.

```sh
diffcarry save ../checkout.carry.json --from claude --latest
diffcarry check ../checkout.carry.json
diffcarry resume ../checkout.carry.json
```

If the worktree has changed, `check` and `resume` report the difference and exit with status 2. Regenerate the handoff from the current project. A checkpoint contains a prompt and fingerprints. It cannot undo edits or restore files.

```text
Stale checkpoint · launch blocked
  Changed again: src/checkout.ts
Create a new handoff from the latest worktree.
```

## What the next agent sees

- The original goal, recent user corrections and optional next step, in chronological order. Long inputs are excerpted. The count tells you how many turns fit.
- Branch, HEAD, visible changed paths, status and available line counts. `.M` means a working-tree edit, `M.` a staged edit and `??` an untracked path.
- Recognized check names and their logged statuses. A successful tool call alone cannot prove that a test passed. Assistant notes are labeled unverified.
- On a return trip, a recognized handoff prompt is unpacked into its user requests. Old snapshots and nested assistant notes are dropped.

The receiving CLI starts a **new** conversation. It leaves both tools' session stores untouched. It does not copy code between machines, migrate native thread IDs or run commands found in a transcript.

## Privacy and limits

- The CLI looks for local JSONL under `$CODEX_HOME/sessions` (default `~/.codex/sessions`) and `$CLAUDE_CONFIG_DIR/projects` (default `~/.claude/projects`). It checks session headers for project matches. Cloud-only chats, non-JSONL storage and some compacted or branched histories can be incomplete or unavailable. Limit per file is 256 MiB in the CLI and 32 MiB in the viewer.
- Filtering skips recognized reasoning, system instructions and raw tool output. Pattern-based masking can miss confidential text in messages or filenames. **Review before sharing.** The HTML report contains the enabled categories of parsed history, including turns outside the display budget. Keep reports and checkpoints private.
- Git checks compare the worktree identity, branch, HEAD, index and visible dirty files. Sensitive-looking names and ignored files are excluded from the path list. Files over 8 MiB, files beyond a 48 MiB total content budget and directories get metadata checks. Submodule contents are not recursively checked. A snapshot is a point-in-time check.
- Launch uses one prompt argument without a shell. It may appear in local process listings. The target CLI can send it to its provider under your normal settings. Clipboard managers may also retain copied text. Only open checkpoints and worktrees you trust.

## Development

```sh
node --test
node scripts/build.mjs
git diff --exit-code -- docs/index.html
```

There are no runtime npm dependencies. Edit `src/` or `web/` and rebuild the standalone viewer. Please use synthetic transcripts in tests and reports. See [CONTRIBUTING.md](CONTRIBUTING.md).
