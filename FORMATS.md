# Supported handoff formats

The durable integration point is a list of role/content messages. A provider-specific adapter only needs to know how to read one export. Any accepted input can then be delivered to any different target in the [registry](src/agents.mjs). Unknown command names and same-agent routes are rejected. Use `markdown` when you just need a fresh prompt.

## Minimal input

```json
[
  {"role":"user","content":"Make file uploads retryable."},
  {"role":"assistant","content":"I added a retry timer."},
  {"role":"user","content":"Only retry network errors. Leave cancellation alone."}
]
```

A `messages` wrapper or one object per JSONL line also works. Text parts with `type` set to `text`, `input_text` or `output_text` are supported. Standard role fields are required. Only user requests and visible assistant text are quoted. Include only one conversation per file. For plain chat logs, start lines with `User:` and `Assistant:`. Role labels inside fenced code blocks are literal. Text labels cannot authenticate who wrote a message. For a raw task use `--from text` deliberately.

## JavaScript API

Use the local source tree or the package root when installed. The parser, merger and formatter have no filesystem, network or model dependencies.

```js
import { parseText, mergeSessions, buildPacket } from './src/index.mjs'

const earlier = parseText('User: Fix retry\nUser: No new dependencies')
const later = parseText('[{"role":"user","content":"No new dependencies"},{"role":"user","content":"Test cancellation"}]')
const handoff = buildPacket(mergeSessions([earlier, later]), {
  target: 'cursor', budget: 4000, pins: [2], includeNotes: false
})
console.log(handoff.text)
console.log(handoff.requests.map(r => [r.segment, r.record, r.reason]))
```

`parseText(text, {from, conversation})` auto-detects messages unless a source is required. `conversation` is a one-based ChatGPT archive index. `createParser()` offers `push(line)` and `finish()` for line-oriented event streams. `buildBrief` returns Markdown and selection details. `buildPacket` returns a portable object. Build from parsed sessions, since the parser owns input filtering and masking.

## Source coverage

| Adapter | Recognized shapes | Local discovery |
| --- | --- | --- |
| [claude](examples/claude.jsonl) | User/assistant JSONL and tool_use/tool_result pairs | `$CLAUDE_CONFIG_DIR/projects`, default `~/.claude/projects` |
| [codex](examples/codex.jsonl) | Session metadata, response items, event-only fallback, selected question replies | `$CODEX_HOME/sessions`, default `~/.codex/sessions` |
| [gemini](examples/gemini.jsonl) | Session ID and project hash with messages or JSONL. Apply supported `$patch` content changes, removals, order changes and `$rewindTo` before extraction | `~/.gemini/tmp/*/chats/session-*.jsonl`. `GEMINI_CLI_HOME` replaces the home directory |
| [copilot](examples/copilot.jsonl) | Session start, user and assistant messages, tool execution pairs. Honor snapshot rewind events when present in a supplied stream | `$COPILOT_HOME/session-state/*/events.jsonl`, default `~/.copilot/session-state/*/events.jsonl` |
| [opencode](examples/opencode.json) | Export with `info` and `messages`. Supports typed transfer messages and older `info.role` / `parts` records | File |
| [chatgpt](examples/chatgpt.json) | One `mapping` tree or array of conversations. Follow the parent chain of `current_node`. Choose one item if several exist | Unpacked JSON file |
| [messages](examples/messages.json) | Role/content array, messages wrapper or JSONL | File, stdin or paste |
| [transcript](examples/transcript.txt) | Role-labelled text | File, stdin or paste |
| [text](examples/task.txt) | Entire input treated as a single user request | Explicit `--from text` or viewer confirmation |

CLI discovery reads up to 512 KiB of headers per candidate. A recorded absolute path must match the current directory or Git worktree, or the recorded Gemini project hash must match the project root or current directory. The CLI rechecks project ownership after parsing. A chat without an origin path or project hash disables implicit Git attachment for the entire merge. `--attach-here` can bind unbound imports but cannot override a mismatched origin. `--no-git` omits snapshots and edit targets.

These readers cover specific stored fields. They do not decode ZIP archives, SQLite databases, media, attachments or cloud-only history. An edited, compacted, branched or partially written history may be incomplete. JSONL counts skipped malformed lines. Other opaque payloads are ignored. Avoid mixing chats in a single log. The CLI accepts regular JSONL files up to 256 MiB, other regular files and stdin up to 32 MiB each. Browser selection is limited to 32 MiB total.

Reference formats include [Gemini chat recording types](https://github.com/google-gemini/gemini-cli/blob/main/packages/core/src/services/chatRecordingTypes.ts), [Copilot SDK session events](https://github.com/microsoft/copilot-sdk/blob/main/nodejs/src/generated/session-events.ts) and [OpenCode session transfer](https://github.com/anomalyco/opencode/blob/dev/packages/schema/src/session-transfer.ts). CLI flags can vary by version. Consult the [Gemini CLI](https://geminicli.com/docs/cli/session-management/), [Copilot CLI](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-command-reference) and [OpenCode CLI](https://opencode.ai/docs/cli/commands/) references if your version rejects a launch flag. Copying the prompt also works.

## Merge and selection rules

1. Read in caller-supplied order. Produce only recognized user and assistant text, narrow tool labels, status evidence and relative edit paths. A logged tool success has a different meaning from a numeric process exit. A nonzero exit and a tool error both warrant investigation.
2. Mask recognized secrets before excerpting. Cap each parsed turn at about 24,000 UTF-16 units, retaining both ends. Detect the longest identical suffix/prefix of consecutive normalized request sequences with the Knuth–Morris–Pratt prefix function. This requires a linear number of turn comparisons per incoming session. Equality is tested after normalization. Separate requests can become identical after redaction.
3. Retain the newest session's assistant notes, checks and edit targets only. Give the original goal, last user turn and additional next step reserved space. In a single pass, bucket remaining turns by likely constraints using multilingual phrases, then recency. Emit the selected excerpts in chronological order. The hard Markdown budget defaults to 6,000 UTF-16 units and accepts 1,800–24,000. This is a character budget, independent of model tokenizers. JSON framing is extra.
4. Preserve visible source references. `record` is a one-based nonblank JSONL record, document traversal position or labelled transcript line. ChatGPT positions count active-path nodes including the root. `segment` numbers the ordered input sessions. A supplied next step has its own virtual segment. For repeated exports, the current merge assigns segment numbers. A prior source and record can be carried by the portable packet. Plain Markdown lacks those references. `constraint` is a heuristic label. Earlier requests may still conflict with newer ones, so review the selection.

## Pin a non-negotiable request

`--pin 2 --pin 4` reserves space for the complete second and fourth user turns after merging. Use one-based turn positions. Source records printed by `--explain` can differ from these positions because a session includes other events. Pins cover normalized, masked text. The formatter refuses already excerpted turns, out-of-range positions and budgets that cannot fit pinned text and the latest turn. A pin controls inclusion. It gives no extra authority to the instruction. Imports never set pins on your behalf.

## Audit request retention

```sh
diffcarry audit examples/messages.json examples/incomplete.json --strict
diffcarry audit examples/messages.json examples/messages.json --json
```

The first command intentionally exits with status 3. The second exits with status 0. Run `auditHandoff(before, after)` on parsed sessions for the same result from JavaScript. The audit compares normalized user turns only. It reads no live Git state and emits only counts and positions. A JSON report uses `diffcarry/audit/1`. Rows have one-based `before` and `after` positions or null, a state and an optional excerpt flag.

- Pair equal requests in occurrence order. Distinct occurrences of repeated wording remain distinct.
- Track the longest increasing subsequence of matched positions to distinguish stable order from movement. Insertions leave unchanged requests in order. For n turns, the position pass costs O(n log n) time and O(n) space after indexing.
- An edit is reported as one missing request and one addition. This detects even a single dropped negation. The algorithm cannot infer intent or decide which version is correct. Redaction or normalization can make distinct texts identical.
- Strict mode exits 3 for missing or moved requests, known excerpts or malformed records. Added requests alone are allowed. A usage or read error exits 1. Without `--strict`, inspect `clean` in the report.
- Use the complete input as the baseline. A selected packet contains only the exported subset. Pasted Markdown loses per-turn excerpt metadata. The audit cannot recover omitted history or verify commands, files or assistant claims.

## Choose the right artifact

| Artifact | Contents | Resume behavior |
| --- | --- | --- |
| Markdown | Reviewed, bounded prompt with user quotes and any enabled context | Paste anywhere. Re-importing the marked prompt recovers user quotes |
| [`diffcarry/handoff/1`](handoff.schema.json) | Same rendered Markdown plus the selected request excerpts, selection reasons, position and coverage counts | Import as JSON. A reader extracts only the request allowlist and never launches a destination from packet content |
| `diffcarry/1` checkpoint | Private prompt, allowlisted destination and Git fingerprints | Use `check` or `resume` in the same project. Exit status 2 on a stale snapshot |
| Local HTML report | Interactive viewer with enabled categories of parsed history | May include text outside the preview budget. Keep it private |

The JSON schema describes emitted packets. The importer checks required request fields and discards unrelated fields, including prior instructions, tools and rendered Markdown. It does not verify authenticity. Never assume redaction removes every secret.

Git coverage includes worktree identity, branch, HEAD, staged index and visible dirty files. Ignored files and sensitive-looking paths are excluded from the visible list. Files over 8 MiB, files beyond a 48 MiB cumulative content budget and directories get metadata checks. Symlinks are fingerprinted by target name. Submodule contents are not checked recursively. More than 1,500 visible dirty paths stops capture. These checks provide a point-in-time comparison.
