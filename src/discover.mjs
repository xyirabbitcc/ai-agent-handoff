import { homedir } from 'node:os'
import { join, resolve, basename } from 'node:path'
import { createReadStream, readdirSync, openSync, closeSync, readSync, lstatSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { createHash } from 'node:crypto'
import { metadata, createParser, parseText } from './session.mjs'
import { sameProject, gitRoot } from './worktree.mjs'

function* candidates(root, depth) {
  let entries
  try { entries = readdirSync(root, { withFileTypes: true }) }
  catch (e) { if (e.code === 'ENOENT') return; throw e }
  for (const item of entries) {
    if (item.name.startsWith('.') || item.name === 'subagents' || item.isSymbolicLink()) continue
    const file = join(root, item.name)
    if (depth && item.isDirectory()) yield* candidates(file, depth - 1)
    if (item.isFile() && file.endsWith('.jsonl') && !item.name.startsWith('agent-')) yield file
  }
}

function header(file) {
  const fd = openSync(file, 'r')
  try {
    let s = ''
    const chunk = Buffer.alloc(16384)
    const decoder = new TextDecoder()
    for (let i = 0; i < 32; i++) {
      const n = readSync(fd, chunk, 0, chunk.length, null)
      if (!n) break
      s += decoder.decode(chunk.subarray(0, n), { stream: true })
      let end
      while ((end = s.indexOf('\n')) !== -1) {
        const line = s.slice(0, end)
        s = s.slice(end + 1)
        try {
          const m = metadata(JSON.parse(line))
          if (m?.cwd || m?.projectHash || m?.child) return m
        } catch { /* tolerate partial records */ }
      }
    }
    try { return metadata(JSON.parse(s)) } catch { return null }
  } finally { closeSync(fd) }
}

export function belongsHere(cwd, session, root = gitRoot(cwd)) {
  if (session.projectHash) {
    return [cwd, root].some(dir => dir && createHash('sha256').update(dir).digest('hex') === session.projectHash)
  }
  return typeof session.cwd === 'string' && sameProject(cwd, session.cwd, root)
}

export function discover(cwd, from, env = process.env) {
  const roots = {
    codex: join(env.CODEX_HOME || join(homedir(), '.codex'), 'sessions'),
    claude: join(env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'projects'),
    copilot: join(env.COPILOT_HOME || join(homedir(), '.copilot'), 'session-state'),
    gemini: join(env.GEMINI_CLI_HOME || homedir(), '.gemini', 'tmp')
  }
  const root = gitRoot(cwd), cache = new Map(), matches = []
  for (const [source, dir] of Object.entries(roots)) {
    if (from && from !== source) continue
    for (const file of candidates(dir, { claude:1, codex:3, copilot:1, gemini:2 }[source])) {
      if (source === 'copilot' && basename(file) !== 'events.jsonl') continue
      if (source === 'gemini' && (!basename(file).startsWith('session-') || !file.endsWith(join('chats',basename(file))))) continue
      let m
      try { m = header(file) } catch { continue }
      if (!m || m.child || m.source !== source || !(m.cwd || m.projectHash)) continue
      const key = source + ':' + (m.projectHash || m.cwd)
      if (!cache.has(key)) cache.set(key, belongsHere(cwd, m, root))
      if (!cache.get(key)) continue
      const stat = lstatSync(file)
      const id = String(m.id || basename(file,'.jsonl')).replace(/[^a-zA-Z0-9_-]/g,'')
      matches.push({ id, file, source, modified: stat.mtimeMs, bytes: stat.size })
    }
  }
  return matches.sort((a,b) => b.modified - a.modified)
}

export async function readSession(file, options = {}) {
  const limit = 32 * 1024 * 1024
  if (file === '-') {
    let bytes = 0
    const chunks = []
    for await (const chunk of process.stdin) {
      bytes += chunk.length
      if (bytes > limit) throw new Error('Standard input exceeds 32 MiB.')
      chunks.push(chunk)
    }
    return parseText(Buffer.concat(chunks).toString('utf8'), options)
  }
  const path = resolve(file)
  const stat = lstatSync(path)
  const streamLines = /\.(?:jsonl|ndjson)$/i.test(file) && options.from !== 'text'
  if (!stat.isFile() || stat.size > (streamLines ? 8 : 1) * limit) {
    throw new Error('Select a regular file up to 32 MiB (256 MiB for JSONL).')
  }
  const stream = createReadStream(path, { encoding: 'utf8' })
  if (!streamLines) {
    let text = ''
    for await (const chunk of stream) text += chunk
    return parseText(text, options)
  }
  const parser = createParser(options)
  const lines = createInterface({ input: stream, crlfDelay: Infinity })
  try {
    for await (const line of lines) parser.push(line)
    return parser.finish()
  } finally { stream.destroy() }
}

export function select(sessions, prefix, latest = false) {
  const choices = prefix ? sessions.filter(s => s.id.startsWith(prefix)) : sessions
  if (!choices.length) throw new Error('No matching session in this project. Try diffcarry list or --file <session.jsonl> (add --no-git for an exported session).')
  if (choices.length > 1 && (!latest || prefix)) throw new Error('Multiple matches. Choose --session <unique-id-prefix> or use --latest without a prefix.')
  return choices[0]
}
