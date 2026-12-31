// Source formats and delivery mechanisms are independent. Only built-in
// commands can start a process. Transcript fields are never executable names.
export const agents = Object.freeze({
  claude:   { name: 'Claude Code', input: 'JSONL', cli: ['claude'], discover: true, demo: 'claude.jsonl' },
  codex:    { name: 'Codex', input: 'JSONL', cli: ['codex'], discover: true, demo: 'codex.jsonl' },
  gemini:   { name: 'Gemini CLI', input: 'JSON / JSONL', cli: ['gemini','--prompt-interactive'], discover: true, demo: 'gemini.jsonl' },
  copilot:  { name: 'Copilot CLI', input: 'events.jsonl', cli: ['copilot','-i'], discover: true, demo: 'copilot.jsonl' },
  opencode: { name: 'OpenCode', input: 'session export JSON', cli: ['opencode','--prompt'], demo: 'opencode.json' },
  chatgpt:  { name: 'ChatGPT', input: 'mapping + current_node', paste: true, demo: 'chatgpt.json' },
  messages: { name: 'Messages', input: 'role/content JSON / JSONL', demo: 'messages.json' },
  transcript: { name: 'Transcript', input: 'role-labelled text', demo: 'transcript.txt' },
  text:     { name: 'Task', input: 'plain text (explicit)', demo: 'task.txt' },
  cursor:   { name: 'Cursor', paste: true },
  windsurf: { name: 'Windsurf', paste: true },
  markdown: { name: 'Markdown', paste: true }
})
export const names = Object.fromEntries(Object.entries(agents).map(([id,a]) => [id, a.name]))
export const sources = Object.keys(agents).filter(id => agents[id].input)
export const targets = Object.keys(agents).filter(id => agents[id].cli || agents[id].paste)
export const other = source => source === 'claude' ? 'codex' : source === 'codex' ? 'claude' : 'markdown'
export function destination(source, target = other(source)) {
  if (!targets.includes(target)) throw new Error('Unknown destination. Try diffcarry formats.')
  if (target === source) throw new Error('Source and target must differ.')
  return target
}
export function launchCommand(target, prompt) {
  if (!targets.includes(target)) throw new Error('Unknown destination.')
  const cli = agents[target].cli
  if (!cli) return null
  return { command: cli[0], args: [...cli.slice(1), prompt] }
}
