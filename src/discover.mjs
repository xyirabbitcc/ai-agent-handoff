import { homedir } from 'node:os'
import { join, resolve, basename } from 'node:path'
import { createReadStream, readdirSync, openSync, closeSync, readSync, lstatSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { metadata, createParser } from './session.mjs'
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
          if (m?.cwd || m?.child) return m
        } catch { /* tolerate partial records */ }
      }
    }
    try { return metadata(JSON.parse(s)) } catch { return null }
  } finally { closeSync(fd) }
}

export function discover(cwd, from, env = process.env) {
  const roots = {
    codex: join(env.CODEX_HOME || join(homedir(), '.codex'), 'sessions'),
    claude: join(env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'projects')
  }
  const root = gitRoot(cwd), cache = new Map(), matches = []
  for (const [source, dir] of Object.entries(roots)) {
    if (from && from !== source) continue
    for (const file of candidates(dir, source === 'claude' ? 1 : 3)) {
      let m
      try { m = header(file) } catch { continue }
      if (!m || m.child || m.source !== source || typeof m.cwd !== 'string') continue
      if (!cache.has(m.cwd)) cache.set(m.cwd, sameProject(cwd, m.cwd, root))
      if (!cache.get(m.cwd)) continue
      const stat = lstatSync(file)
      const id = String(m.id || basename(file,'.jsonl')).replace(/[^a-zA-Z0-9_-]/g,'')
      matches.push({ id, file, source, modified: stat.mtimeMs, bytes: stat.size })
    }
  }
  return matches.sort((a,b) => b.modified - a.modified)
}

export async function readSession(file) {
  const path = resolve(file)
  const stat = lstatSync(path)
  if (!stat.isFile() || stat.size > 256 * 1024 * 1024) throw new Error('Select a regular JSONL file up to 256 MiB.')
  const parser = createParser()
  const stream = createReadStream(path, { encoding: 'utf8' })
  const lines = createInterface({ input: stream, crlfDelay: Infinity })
  for await (const line of lines) parser.push(line)
  return parser.finish()
}

export function select(sessions, prefix, latest = false) {
  const choices = prefix ? sessions.filter(s => s.id.startsWith(prefix)) : sessions
  if (!choices.length) throw new Error('No matching session in this project. Try diffcarry list or --file <session.jsonl> (add --no-git for an exported session).')
  if (choices.length > 1 && (!latest || prefix)) throw new Error('Multiple matches. Choose --session <unique-id-prefix> or use --latest without a prefix.')
  return choices[0]
}
