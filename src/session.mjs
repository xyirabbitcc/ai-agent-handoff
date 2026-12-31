// The parser is also bundled into the offline viewer. Only explicitly recognized
// role/content pairs can become excerpts. Tool output is never copied as prose.
import { names, other } from './agents.mjs'
import { createAdapter, readDocument, parseTranscript, isTranscript } from './adapters.mjs'
export { names, other }
export const MARK = '<!-- diffcarry:1 -->'

export function clean(text) {
  return String(text ?? '').replace(/\r\n?/g, '\n')
    .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, '')
}

export function scrub(text, counter = { masks: 0 }) {
  const hide = () => { counter.masks++; return '[redacted]' }
  return clean(text)
    .replace(/-----BEGIN [\w ]*PRIVATE KEY-----[\s\S]*?(?:-----END [\w ]*PRIVATE KEY-----|$)/gi, hide)
    .replace(/\b(?:https?|postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^\s"'<>/]+@/gi, hide)
    .replace(/\b(?:authorization|proxy-authorization|cookie|set-cookie)["']?\s*[:=]\s*[^\n]+/gi, hide)
    .replace(/\b(?:bearer|basic)\s+[a-z0-9+._~/-]{8,}=*/gi, hide)
    .replace(/(?:[\w-]{0,50}[_-])?(?:api[_-]?key|access[_-]?key|password|passwd|token|secret|private[_-]?key|client[_-]?secret|auth[_-]?token|pwd|\u5bc6\u94a5|\u5bc6\u7801)["']?\s*[:=]\s*(?:"[^"\n]*"|'[^'\n]*'|[^\s,;]+)/gi, hide)
    .replace(/\b(?:sk-[\w-]{10,}|gh[pousr]_[\w-]{12,}|github_pat_[\w-]{12,}|glpat-[\w-]{12,}|xox[baprs]-[\w-]{8,}|(?:AKIA|ASIA)[A-Z0-9]{16}|eyJ[\w-]{5,}\.[\w-]+\.[\w-]+)/g, hide)
    .replace(/(?:\/Users\/|\/home\/|[A-Za-z]:\\Users\\)[^/\\\n"'<> ]+/g, '~')
}

export const sensitive = path =>
  /(?:^|\/)(?:\.env(?:[.-].*)?|\.ssh|\.aws|\.gnupg|\.npmrc|\.netrc|\.pypirc|\.git|id_(?:rsa|dsa|ecdsa|ed25519).*|[^/]*(?:credential|secret|password|private[_-]?key|token\.json|auth\.json)[^/]*|[^/]+\.(?:key|pem|p12|pfx|kdbx|jks|carry\.json))(?:\/|$)/i.test(path.replaceAll('\\', '/'))

function decode(s) {
  try { return JSON.parse(s) } catch { return null }
}

function extractUser(value) {
  const s = value.trim()
  if (/^<(?:environment_context|system-reminder|permissions instructions|local-command-|command-name|task-notification|ide_opened_file|ide_selection|turn_aborted|user_instructions|app-context|skills_instructions|subagent_notification)/i.test(s) ||
      /^# (?:AGENTS\.md instructions for|Instructions from AGENTS\.md)/i.test(s) ||
      /^\[Request interrupted by user/.test(s)) return ''
  if (s.startsWith('<send_user_message_question_reply>')) {
    const a = decode(s.replace(/^<[^>]+>|<\/[^>]+>$/g, '').trim())
    return Array.isArray(a) ? a.map(x => {
      const q = decode(x?.questionItemId)
      return typeof x?.answer === 'string' ? (Array.isArray(q) && typeof q[2] === 'string' ? q[2] + '\n→ ' : '') + x.answer : ''
    }).filter(Boolean).join('\n') : ''
  }
  return s
}

function textParts(content) {
  if (typeof content === 'string') return [content]
  return Array.isArray(content) ? content.filter(p =>
    !p?.synthetic && !p?.hidden && !p?.ignored && !p?.thought && !p?.thoughtSignature &&
    ![p?.phase,p?.channel].some(c => ['analysis','reasoning'].includes(c)) && ['text','input_text','output_text'].includes(p?.type) && typeof p.text === 'string'
  ).map(p => p.text) : []
}

// An earlier DiffCarry prompt is a container. Retain its user turns only,
// dropping stale Git state, tool notes and nested formatting on the return trip.
function unpack(text) {
  if (!text.startsWith(MARK + '\n')) return [text]
  const section = text.split('<!-- requests -->')[1]?.split('<!-- /requests -->')[0] || ''
  return [...section.matchAll(/^> (.*(?:\n> .*)*)/gm)].map(m => m[1].replace(/\n> /g, '\n'))
}

function checkName(cmd) {
  if (typeof cmd !== 'string' || /[;&|$`<>\n]/.test(cmd)) return ''
  const match = cmd.trim().match(/^(?:(?:(?:npx|bunx|pnpm exec|uv run|poetry run|python3? -m) )?(?:pytest|unittest|jest|vitest|playwright test|tsc|eslint|ruff check|mypy)|(?:yarn|pnpm|npm|bun)(?: run)? (?:test|build|lint|typecheck|check)|node --test|go test|cargo (?:test|check|clippy)|dotnet test|mvn test|make (?:test|check))(?=\s|$)/)
  return match?.[0] || ''
}

function safePath(raw, cwd) {
  if (typeof raw !== 'string' || /[\r\n]/.test(raw)) return ''
  let name = raw.replaceAll('\\', '/')
  const base = cwd?.replaceAll('\\', '/').replace(/\/$/, '')
  if (base && name.startsWith(base + '/')) name = name.slice(base.length + 1)
  if (/^(?:\/|~|[A-Za-z]:)|(?:^|\/)\.\.(?:\/|$)/.test(name) || sensitive(name)) return ''
  return scrub(name).slice(0, 210)
}

export function metadata(row) {
  if (row?.type === 'session_meta' && row.payload) {
    const p = row.payload
    return { source: 'codex', id: p.id || p.session_id, cwd: p.cwd, child: !!p.source?.subagent }
  }
  if (row?.type === 'session.start' && row.data) {
    return { source: 'copilot', id: row.data.sessionId, cwd: row.data.context?.cwd, child: !!row.agentId }
  }
  if (row?.sessionId && typeof row.projectHash === 'string') {
    return { source: 'gemini', id: row.sessionId, projectHash: row.projectHash, child: row.kind === 'subagent' }
  }
  if (['assistant','user','system','progress'].includes(row?.type) && (row.cwd || row.sessionId || row.message)) {
    return { source: 'claude', id: row.sessionId, cwd: row.cwd, child: !!row.isSidechain }
  }
  return null
}

export function createParser(options = {}) {
  const meta = { source: '', id: '', cwd: '' }
  const stats = { masks: 0, invalid: 0, lines: 0, omitted: 0, inherited: 0 }
  const conversation = [], fallback = [], files = new Set(), checks = [], pending = new Map()
  function identify(source, id = '', cwd = '', projectHash = '') {
    if (meta.source && meta.source !== source || meta.id && id && meta.id !== id ||
        meta.projectHash && projectHash && meta.projectHash !== projectHash) {
      throw new Error('Mixed sessions. Choose a single transcript per file.')
    }
    meta.source ||= source
    if (typeof id === 'string') meta.id ||= id
    if (typeof cwd === 'string') meta.cwd ||= cwd
    if (typeof projectHash === 'string' && projectHash) meta.projectHash ||= projectHash
  }
  function speak(role, content, alt = false, ref = {}) {
    const raw = textParts(content).map(t => role === 'user' ? extractUser(t) : t.trim()).filter(Boolean).join('\n')
    if (!raw) return
    const parts = role === 'user' ? unpack(raw) : [raw]
    if (role === 'user' && raw.startsWith(MARK)) stats.inherited++
    for (const part of parts) {
      if (!part.trim()) continue
      const list = alt ? fallback : conversation
      // Scrub before truncation to avoid cutting a credential in half.
      const value = scrub(part, stats).replaceAll('<!--', '‹!--').trim()
      if (!value) continue
      list.push({ role, origin: {
        source: ref.source || meta.source, record: ref.record || stats.lines, inherited: !!ref.inherited || parts[0] !== raw,
        truncated: !!ref.truncated || value.length > 24000
      }, text: value.length <= 24000 ? value : value.slice(0, 12000) + '\n… [excerpt] …\n' + value.slice(-12000), order: conversation.length + fallback.length })
    }
  }
  function tool(id, name, args) {
    if (!args || typeof args !== 'object') return
    const path = ['Write','Edit','MultiEdit','NotebookEdit','write_file','replace','edit','create','write'].includes(name) &&
      safePath(args.file_path || args.notebook_path || args.filePath || args.path, meta.cwd)
    if (path) files.add(path)
    if (!id || !['Bash','exec_command','shell_command','shell','bash','powershell','run_shell_command'].includes(name)) return
    const cmd = args.cmd || args.command
    const label = checkName(Array.isArray(cmd) ? cmd.at(-1) : cmd)
    if (!label) return
    const check = { label, result: 'unknown' }
    checks.push(check)
    pending.set(id, check)
  }
  function result(id, status) {
    const check = pending.get(id)
    if (check) check.result = status
    pending.delete(id)
  }
  const sink = { meta, stats, identify, speak, tool, result }
  const adapter = createAdapter(sink)
  function push(line) {
    if (!line.trim()) return
    stats.lines++
    const r = decode(line.trimStart())
    if (!r || typeof r !== 'object') { stats.invalid++; return }
    const m = metadata(r)
    if (m?.child && ['gemini','copilot','codex'].includes(m.source)) throw new Error('Select a main session, not a subagent.')
    if (r.isSidechain || r.isMeta || r.isSynthetic) return
    if (adapter.push(r, m)) return
    if (m) identify(m.source, m.id, m.cwd)
    if (r.type === 'response_item' || r.type === 'event_msg') identify('codex')
    const p = r.payload
    if (r.type === 'response_item' && p) {
      if (p.type === 'message' && ['user','assistant'].includes(p.role) && !['analysis','reasoning'].includes(p.phase)) {
        speak(p.role, p.content)
      } else if (p.type === 'function_call') {
        tool(p.call_id, p.name, typeof p.arguments === 'object' ? p.arguments : decode(p.arguments))
      } else if (p.type === 'custom_tool_call' && p.name === 'apply_patch' && typeof p.input === 'string') {
        for (const f of p.input.matchAll(/^\*\*\* (?:Add|Update|Delete) File: (.+)$/gm)) {
          const path = safePath(f[1], meta.cwd)
          if (path) files.add(path)
        }
      } else if (p.type === 'function_call_output' && pending.has(p.call_id)) {
        const out = typeof p.output === 'string' ? p.output.slice(0, 1000) : ''
        const status = decode(out)?.metadata?.exit_code ?? out.match(/^(?:Process exited with code |Exit code: )(-?\d+)\b/m)?.[1]
        result(p.call_id, /^-?\d+$/.test(String(status)) ? 'exit ' + Number(status) : 'unknown')
      }
    } else if (r.type === 'event_msg' && p) {
      if (p.type === 'user_message' || p.type === 'agent_message') speak(p.type === 'user_message' ? 'user' : 'assistant', p.message, true)
    } else if (['user','assistant'].includes(r.type) && r.message) {
      const c = r.message.content
      if (Array.isArray(c)) for (const block of c) {
        if (block?.type === 'tool_use' && r.type === 'assistant') tool(block.id, block.name, block.input)
        if (block?.type === 'tool_result' && r.type === 'user') {
          result(block.tool_use_id, block.is_error === true ? 'tool error' : block.is_error === false ? 'tool OK' : 'unknown')
        }
      }
      if (!r.isCompactSummary && !r.isApiErrorMessage && (!r.message.role || r.message.role === r.type)) speak(r.type, c)
    }
  }
  function finish() {
    adapter.finish()
    const roles = new Set(conversation.map(c => c.role))
    const all = [...conversation, ...fallback.filter(f => !roles.has(f.role))].sort((a,b) => a.order - b.order)
    const requests = all.filter(p => p.role === 'user')
    const users = requests.map(p => p.text)
    const origins = requests.map(p => p.origin)
    if (!users.length || !meta.source) throw new Error('No supported user turns. Try diffcarry formats or paste a labelled transcript.')
    const notes = all.filter(p => p.role === 'assistant').map(p => p.text)
    stats.omitted = Math.max(0, stats.lines - all.length - stats.invalid)
    if (options.from && options.from !== meta.source) throw new Error('The selected transcript belongs to a different source.')
    return { ...meta, stats, users, origins, notes, checks, files: [...files] }
  }
  return { push, finish, document: obj => readDocument(obj, sink, adapter, options),
    transcript: (value, plain) => parseTranscript(value, sink, plain) }
}

export function parseText(text, options = {}) {
  if (typeof text !== 'string') throw new Error('Expected a string transcript.')
  const input = text.replace(/^\uFEFF/, '').trim()
  const parser = createParser(options)
  const plain = options.from === 'text' || input.startsWith(MARK + '\n')
  if (plain || isTranscript(input)) {
    parser.transcript(input, plain)
  } else {
    const doc = (input.startsWith('{') || input.startsWith('[')) ? decode(input) : null
    if (!doc || !parser.document(doc)) for (const line of input.split('\n')) parser.push(line)
  }
  return parser.finish()
}
