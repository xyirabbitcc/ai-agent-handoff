// Match a suffix of the accumulated requests with a prefix of the next
// transcript. KMP bounds the work by the incoming length, even for repeated
// turns. Never use fuzzy equivalence for user corrections.
function overlap(left, right) {
  const n = Math.min(left.length, right.length)
  if (!n) return 0
  const fail = new Uint32Array(n)
  let j = 0
  for (let i = 1; i < n; i++) {
    while (j && right[i] !== right[j]) j = fail[j - 1]
    if (right[i] === right[j]) j++
    fail[i] = j
  }
  j = 0
  for (let i = left.length - n; i < left.length; i++) {
    while (j && left[i] !== right[j]) j = fail[j - 1]
    if (left[i] === right[j]) j++
  }
  return j
}

export function mergeSessions(sessions) {
  if (!sessions.length || sessions.some(s => !s.users?.length)) throw new Error('Select at least one non-empty session.')
  if (sessions.length === 1) return sessions[0]
  const users = [], origins = []
  const stats = { masks: 0, invalid: 0, lines: 0, omitted: 0, inherited: 0, segments: 0, overlap: 0 }
  for (const s of sessions) {
    const count = overlap(users, s.users)
    for (let i = count; i < s.users.length; i++) {
      users.push(s.users[i])
      const origin = s.origins?.[i] || { source: s.source, record: i + 1 }
      origins.push({ ...origin, segment: stats.segments + (origin.segment || 1) })
    }
    for (const key of ['masks','invalid','lines','omitted','inherited']) stats[key] += s.stats[key] || 0
    stats.segments += s.stats.segments || 1
    stats.overlap += count + (s.stats.overlap || 0)
  }
  // Only the final session may supply unverified assistant notes, edit targets
  // and recorded checks. Combining old tool outcomes suggests false freshness.
  return { ...sessions.at(-1), users, origins, stats }
}
