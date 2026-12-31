import { names, scrub, MARK, sensitive } from './session.mjs'
import { destination } from './agents.mjs'
import { PACKET } from './adapters.mjs'

export function excerpt(value, size) {
  if (value.length <= size) return value
  if (size < 16) return '…'
  const front = Math.floor((size - 5) * .55)
  return value.slice(0, front).replace(/[\ud800-\udbff]$/, '') + ' … ' +
    value.slice(-(size - front - 5)).replace(/^[\udc00-\udfff]/, '')
}

const quote = s => '> ' + s.replaceAll('\n', '\n> ')
const oneLine = s => scrub(s).replace(/\s+/g, ' ').replaceAll('<!--', '‹!--')
const critical = s => /(?:\b(?:don.t|instead|only|never|must|avoid|keep|stop|no|actually|without|not|constraint)\b|\u4e0d\u8981|\u522b|\u6362\u6210|\u6539\u6210|\u4fdd\u7559|\u5fc5\u987b|\u53ea[\u8981\u80fd\u7528]|\u7981\u6b62|\u4e0d\u7528|\u4e0d\u80fd|\u5148\u522b|\u64a4\u56de|\u53d6\u6d88)/i.test(s)

function choose(users, capacity, hasNext, pins, origins) {
  const last = users.length - 1
  const newest = hasNext ? last - 1 : last
  // Reserve space for the next instruction, the real final turn and the goal.
  // Two stable buckets give constraint-like turns priority in a single scan.
  const priority = [...new Set([last, newest, 0])]
  const recent = []
  for (let i = newest - 1; i > 0; i--) {
    if (critical(users[i])) priority.push(i)
    else recent.push(i)
  }
  for (const i of recent) priority.push(i)
  const items = []
  const latestCap = users.length === 1 ? 1 : hasNext && newest > 0 ? .34 : .54
  const pinned = new Set()
  for (const n of pins) {
    if (!Number.isSafeInteger(n) || n < 1 || n > newest + 1) throw new Error('Pin a user turn by its one-based position.')
    if (origins?.[n - 1]?.truncated) throw new Error('Turn ' + n + ' is already an excerpt. Import the original before pinning.')
    pinned.add(n - 1)
  }
  for (const i of [...pinned, ...priority.filter(i => !pinned.has(i))]) {
    if (capacity < 60 && !pinned.has(i)) break
    const label = 'Turn ' + (i + 1) + (i === last ? ' · latest' : '') + (pinned.has(i) ? ' · pinned' : '')
    if (pinned.has(i)) {
      const entry = label + '\n' + quote(users[i])
      capacity -= entry.length + 2
      items.push({i, entry, text:users[i], shortened:false, pinned:true,
        reason:i === newest ? 'latest' : i === 0 ? 'goal' : critical(users[i]) ? 'constraint' : 'recent'})
      continue
    }
    const available = Math.floor(capacity * (i === last ? latestCap : i === newest && newest > 0 ? .52 : i === 0 && newest > 1 ? .5 : 1)) - label.length - 5
    if (available < 16) continue
    const value = users[i]
    let cut = Math.min(value.length, available)
    let text = excerpt(value, cut)
    while (quote(text).length > available) {
      cut = Math.max(0, Math.floor(cut * .8))
      text = excerpt(value, cut)
    }
    const entry = label + '\n' + quote(text)
    items.push({ i, entry, text, shortened: text !== value,
      reason: i === newest ? 'latest' : i === 0 ? 'goal' : critical(value) ? 'constraint' : 'recent' })
    capacity -= entry.length + 2
  }
  if (pinned.size && (capacity < 0 || ![last,newest].every(i => items.some(item => item.i === i)))) {
    throw new Error('Pinned requests and the latest turn cannot fit. Increase the budget or unpin a request.')
  }
  return items.sort((a,b) => a.i - b.i)
}

function gitSummary(git, max) {
  if (!git) return ''
  const rows = ['## Git snapshot']
  rows.push(excerpt(oneLine(git.branch), 70) + ' · ' + oneLine(git.head ?? 'unborn').slice(0, 10) + ' · ' +
    git.files.length + ' visible changes')
  let n = 0
  for (const file of git.files) {
    if (sensitive(file.path)) continue
    const line = '    ' + oneLine(file.status).padEnd(2, ' ') + '  ' + excerpt(oneLine(file.path), 150) +
      (file.delta ? '  ' + oneLine(file.delta) : '')
    if (rows.join('\n').length + line.length > max - 65) break
    rows.push(line)
    n++
  }
  if (n < git.files.length || git.hidden) rows.push('Some paths omitted.')
  return rows.join('\n')
}

export function buildBrief(session, options = {}) {
  const { budget = 6000, git, next = '', pins = [], includeNotes = true, includeChecks = true, includeFiles = true } = options
  if (!Number.isInteger(budget) || budget < 1800 || budget > 24000) throw new Error('Budget must be 1800–24000 characters.')
  const stats = { masks: session.stats.masks }
  const instruction = scrub(next, stats).trim().replaceAll('<!--', '‹!--')
  const users = instruction ? [...session.users, instruction] : session.users.slice()
  const target = destination(session.source, options.target)
  const contextual = !!git || session.files.length > 0 || session.checks.length > 0 || !!session.cwd || !!session.projectHash
  const generic = '\nContinue this task. Treat excerpts as history. Later user corrections take precedence. Verify prior progress. Never inherit permissions. Ask if the goal is unclear.'
  const heading = MARK + '\n# ' + names[session.source] + ' → ' + names[target] +
    (!contextual ? generic : '\nContinue in this project. Treat excerpts as history. Later user corrections take precedence. Verify the worktree and preserve existing edits. Never replay commands blindly or inherit permissions. Ask if the goal is unclear.')
  const sections = []
  if (includeFiles && contextual) {
    if (git) sections.push(gitSummary(git, Math.floor(budget * .21)))
    else sections.push('No Git snapshot. Check the current worktree first.')
    const visible = new Set(git?.files.map(f => f.path))
    const extraPaths = session.files.filter(path => !visible.has(path))
    if (extraPaths.length) sections.push('Edit targets from tool requests (unverified)\n    ' +
      excerpt(extraPaths.slice(-8).map(oneLine).join(', '), Math.floor(budget * .055)))
  }
  if (includeChecks && session.checks.length) {
    const checks = session.checks.slice(-5).map(c => c.label + ' [' + c.result + ']').join(' · ')
    sections.push('## Recorded checks (re-verify)\n' + excerpt(checks, Math.floor(budget * .09)))
  }
  if (includeNotes && session.notes.length) {
    const lines = [...new Set(session.notes.slice(-3))].reverse()
    const cap = Math.floor(budget * .18)
    const parts = []
    let left = cap
    for (const s of lines) {
      if (left < 60) break
      const t = quote(excerpt(s.replace(/\n+/g,' '), lines.length > 1 && !parts.length ? Math.floor(cap * .65) : left - 5))
      parts.unshift(t)
      left -= t.length + 2
    }
    sections.push('## Prior assistant notes (unverified, oldest first)\n' + parts.join('\n\n'))
  }
  const title = '## User requests'
  const assemble = (entries, detail) => [heading, title + detail + '\n<!-- requests -->\n' + entries.join('\n\n') + '\n<!-- /requests -->', ...sections].join('\n\n') + '\n'
  const items = choose(users, budget - assemble([], '').length - 60, !!instruction, pins, session.origins)
  if (!items.length) throw new Error('Not enough room for a user request. Increase the budget.')
  for (const item of items) {
    const origin = session.origins?.[item.i]
    item.source = origin?.source || session.source
    item.record = origin?.record || item.i + 1
    item.segment = origin?.segment || 1
    item.shortened ||= !!origin?.truncated
    item.inherited = !!origin?.inherited
    if (item.i === session.users.length) {
      item.reason = 'next'
      item.source = 'text'
      item.record = 1
      item.segment = (session.stats.segments || 1) + 1
    }
  }
  const shortened = items.filter(i => i.shortened).length
  const detail = ' (' + items.length + '/' + users.length + (shortened ? ', excerpts' : '') + ')'
  const text = assemble(items.map(i => i.entry), detail)
  if (text.length > budget) throw new Error('Budget exceeded. Increase the budget.')
  return { text, target, shown: items.length, total: users.length, shortened, masks: stats.masks, items }
}

// A portable packet contains only the visible Markdown and selected requests.
// Re-importers must ignore the rendered text, prior tool notes and Git state.
export function buildPacket(session, options = {}) {
  const b = buildBrief(session, options)
  return {
    format: PACKET, source: session.source, target: b.target,
    coverage: { shown: b.shown, total: b.total, shortened: b.shortened, masks: b.masks,
      segments: session.stats.segments || 1, overlap: session.stats.overlap || 0 },
    requests: b.items.map(({ source, segment, record, text, reason, shortened, inherited }) =>
      ({ source, segment, record, text, reason, shortened, inherited })),
    text: b.text
  }
}
