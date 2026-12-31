# Contributing to DiffCarry

A small synthetic transcript is the most useful report. Include the source CLI version, the expected user turns and the fields that were missing or should have been excluded. Remove real credentials, names, paths and proprietary text. Never upload an actual session, a private HTML report or a checkpoint.

- Describe input and delivery independently in `src/agents.mjs`. A paste destination needs no native importer. Document the exact scope and limits in `FORMATS.md`.
- Keep provider readers in `src/adapters.mjs` or the existing Claude Code and Codex paths in `src/session.mjs`. Use the shared collector. Add a small fixture in `examples/`, register it and update the packet schema and route tests.
- Preserve chronology, user corrections and source positions when changing `src/relay.mjs`. Do not carry stale tool state between sessions.
- The shared parser lives in `src/session.mjs`. Only add explicit message shapes, and include a negative test showing that tool results and hidden reasoning stay out.
- In `src/audit.mjs`, keep diagnostics free of chat text. Test repeated turns, missing requests, reordered requests and failures under `--strict`.
- The Markdown builder in `src/brief.mjs` owns the character budget and round-trip markers. Keep the newest request readable.
- `src/worktree.mjs` and `src/discover.mjs` handle Git and local file access. The browser should remain standalone.
- Use `textContent` for all transcript data in the viewer. Keep the page usable without a network connection.
- Run `node --test` and `node scripts/build.mjs` with Node 20 or newer. Commit the regenerated `docs/index.html`. Check both themes, the audit view and a narrow viewport when changing the viewer.

For a sensitive issue, use GitHub private vulnerability reporting if available. Avoid including the triggering private text in a public issue.
