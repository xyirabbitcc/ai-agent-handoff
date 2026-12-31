// Match equal occurrences in order. A longest increasing subsequence of
// their new positions minimizes moved flags for that fixed pairing.
// The report contains only positions, never the original user text.
export function auditHandoff(before, after) {
  const positions = new Map()
  for (let i = 0; i < after.users.length; i++) {
    const text = after.users[i]
    if (!positions.has(text)) positions.set(text, { indexes: [], cursor: 0 })
    positions.get(text).indexes.push(i)
  }
  const taken = new Set()
  const prev = [], tails = [], rows = []
  for (let i = 0; i < before.users.length; i++) {
    const group = positions.get(before.users[i])
    const j = group?.indexes[group.cursor++]
    const row = { before: i + 1, after: j == null ? null : j + 1, state: 'missing' }
    rows.push(row)
    if (j == null) continue
    taken.add(j)
    row.state = 'moved'
    let lo = 0, hi = tails.length
    while (lo < hi) {
      const mid = (lo + hi) >>> 1
      if (rows[tails[mid]].after < row.after) lo = mid + 1
      else hi = mid
    }
    prev[i] = tails[lo - 1]
    tails[lo] = i
  }
  for (let i = tails.at(-1); i != null; i = prev[i]) rows[i].state = 'kept'
  for (let j = 0; j < after.users.length; j++) {
    if (!taken.has(j)) rows.push({ before: null, after: j + 1, state: 'added' })
  }
  const counts = { kept:0, moved:0, missing:0, added:0, excerpts:0 }
  for (const row of rows) {
    counts[row.state]++
    if (before.origins?.[row.before - 1]?.truncated || after.origins?.[row.after - 1]?.truncated) {
      row.excerpt = true
      counts.excerpts++
    }
  }
  const invalid = (before.stats?.invalid || 0) + (after.stats?.invalid || 0)
  return { format:'diffcarry/audit/1', clean: !(counts.missing || counts.moved || counts.excerpts || invalid),
    counts, invalid, rows }
}

export function printAudit(report) {
  const { kept, moved, missing, added, excerpts } = report.counts
  const out = [(report.clean ? 'OK' : 'REVIEW') + ' · ' + kept + ' kept · ' + missing + ' missing · ' +
    moved + ' moved · ' + added + ' added · ' + excerpts + ' excerpts']
  if (report.invalid) out.push(report.invalid + ' unreadable record(s)')
  for (const row of report.rows) {
    if (row.state === 'kept' && !row.excerpt) continue
    out.push('  ' + (row.before ? '#' + row.before : '—') + ' → ' + (row.after ? '#' + row.after : '—') +
      '  ' + row.state + (row.excerpt ? ' · excerpt' : ''))
  }
  return out.join('\n')
}
