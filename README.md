# DiffCarry · AI Agent Handoff

**Switch coding agents without losing the correction that mattered.** Merge chats, pin requirements and check what made it into the next prompt. Runs locally as a CLI, JavaScript library or offline page.

[**Try the missing-request demo →**](https://xyirabbitcc.github.io/ai-agent-handoff/?from=gemini&to=codex&demo=audit) · [Open the editor](https://xyirabbitcc.github.io/ai-agent-handoff/) · [Download offline HTML](https://github.com/xyirabbitcc/ai-agent-handoff/raw/refs/heads/main/docs/index.html) · [API & formats](FORMATS.md) · [MIT](LICENSE)

> “Only retry network failures. Never retry a cancelled upload or an HTTP 4xx.”

Your next agent gets “retry failed uploads” and a failing test. The exception above disappeared. **Try it in 10 seconds** — [open the example](https://xyirabbitcc.github.io/ai-agent-handoff/?from=gemini&to=codex&demo=audit), click **Restore**, then open **Brief** and pin request 2. Check the exact outgoing text in **Markdown**.

[![DiffCarry request audit with a missing cancellation rule and a Restore button](assets/audit.png)](https://xyirabbitcc.github.io/ai-agent-handoff/?from=gemini&to=codex&demo=audit)

## Run a handoff

With Node.js 20 or newer, try a synthetic session first. Preparing the handoff uses no model, API key or third-party runtime package.

```sh
npx github:xyirabbitcc/ai-agent-handoff demo --from gemini --to codex --pin 2
```

To work locally, clone once and link the command.

```sh
git clone https://github.com/xyirabbitcc/ai-agent-handoff.git
cd ai-agent-handoff
npm link
diffcarry formats
```

In your own project, pause your current agent, run `diffcarry list` and pick a route.

```sh
diffcarry to codex --from gemini
diffcarry to claude                           # Codex → Claude Code
diffcarry to codex                            # Claude Code → Codex
diffcarry to opencode --from copilot
diffcarry to cursor --file chat.json --copy
```

Direct launch requires a locally installed CLI and your own login. Review the prompt and type `yes` in an interactive terminal to start a fresh conversation. The original sessions stay untouched. Cursor, Windsurf and web chats use copy and paste. No code or native session credentials are migrated.

## Test what survives

Run these commands in the clone. All fixtures are synthetic.

```sh
# The second file is missing the cancellation rule.
diffcarry audit examples/messages.json examples/incomplete.json

# Merge two chats and keep request 2 in full.
diffcarry preview --file examples/messages.json --file examples/transcript.txt --pin 2 --to cursor --explain --json > ../handoff.json

# Gate a workflow on the result.
diffcarry audit examples/messages.json ../handoff.json --strict
```

The first audit reports a missing request at position 2. The merge turns five requests into four by matching the repeated boundary. The strict audit passes because all three original requests remain in order, followed by the new one.

| Control | What it checks |
| --- | --- |
| `--pin 2` | Includes that normalized request in full or blocks export. Repeat the flag to pin more turns. |
| `--explain` | Shows which source record each excerpt came from and why it was selected. |
| `audit --strict` | Returns exit code 3 for missing or moved requests, detected excerpts or invalid records. Edits count as a removal and an addition. |
| `check` and `resume` | Return exit code 2 on a stale Git checkpoint, including edits to files that were already dirty. |

The audit matches exact text after normalization and masking. It cannot judge meaning. Review both sides when instructions change. The CLI audit only prints positions and counts, so it can run in CI without printing chat text.

## Supported routes

| Source | Input | Find by project | Destination |
| --- | --- | --- | --- |
| Claude Code, Codex | JSONL | Yes | Launch or paste |
| Gemini CLI | JSON / JSONL | JSONL | Launch or paste |
| GitHub Copilot CLI | `events.jsonl` | Yes | Launch or paste |
| OpenCode | Session export JSON | File | Launch or paste |
| ChatGPT | `mapping` and `current_node` JSON | File | Paste |
| Cursor, Windsurf and other assistants | Role-labelled transcript or role/content messages | File or paste | Paste |

Choose **Markdown** for any assistant that accepts text. The interface and generated guidance are in English. Source messages keep their original language.

[![Light theme editor with the second Gemini request pinned for a new Codex conversation](assets/preview.png)](https://xyirabbitcc.github.io/ai-agent-handoff/?from=gemini&to=codex)

## Build your own workflow

| Goal | Command or option |
| --- | --- |
| Choose a session | `--session <unique-id-prefix>` or `--latest` by modification time |
| Merge exports | Repeat `--file` from oldest to newest. Use `--file -` for stdin. |
| Select one ChatGPT conversation | `--file conversations.json --conversation 2` |
| Set the next step | `--next "Test cancellation first. Leave the changes uncommitted."` |
| Control the prompt | `--budget 4000`, `--no-notes`, `--no-checks`, `--no-git` |
| Bind a chat with no project metadata | `--attach-here` after checking the directory |
| Export without launching | `--print`, `--copy`, `--json` or `--html ../review.local.html` |

The [JavaScript API](FORMATS.md#javascript-api) reads role/content messages and provider exports. The [JSON packet](handoff.schema.json) contains only the reviewed prompt, selected requests and their references. Importing it again recovers the selected user turns and drops stale assistant notes and tool state. A [worked example](examples/audit.mjs) runs with `node examples/audit.mjs`.

## Catch a stale handoff

```sh
diffcarry save ../upload.carry.json --from gemini --to codex --latest
diffcarry check ../upload.carry.json
diffcarry resume ../upload.carry.json
```

The CLI compares worktree identity, branch, HEAD, the staged index and visible dirty paths. If a covered file changes again, it blocks the launch. Regenerate the brief after reviewing the changes. A checkpoint contains fingerprints and a prompt. It cannot restore files.

## Privacy and limits

- The [viewer](docs/index.html) works offline, including comparisons. Share links carry only sample options. The browser sees only the files you supply. Unbound imports omit Git by default and a foreign project requires `--no-git`.
- Masking can miss sensitive data. Check the full outgoing text before sharing. A private HTML report may contain enabled history outside the character budget. Keep reports, exports and checkpoints out of version control.
- Launch passes a single prompt argument without a shell. It can appear in process listings. The agent can send it to its provider. Clipboard managers may keep copies.
- The Git check excludes ignored and sensitive-looking paths from visible coverage. Files above 8 MiB or past a cumulative 48 MiB use metadata checks. See [exact limits](FORMATS.md).
- Provider exports can change. The tests use synthetic fixtures. Please [report missing formats](https://github.com/xyirabbitcc/ai-agent-handoff/issues/new) with a minimal invented example.

## Contribute

Run `node --test`, then `node scripts/build.mjs` and `git diff --exit-code -- docs/index.html`. See [Contributing](CONTRIBUTING.md) to add an adapter or test a new export. If DiffCarry caught a lost instruction for you, a GitHub star helps others find it.
