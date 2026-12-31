import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { auditHandoff, buildBrief, buildPacket, parseText } from '../src/index.mjs'
import { printAudit } from '../src/audit.mjs'

const make = (...rows) => parseText(JSON.stringify(rows.map(content=>({role:'user',content}))))
const root = new URL('../',import.meta.url)
const run = (...args) => spawnSync(process.execPath,['bin/diffcarry.mjs',...args],
  {cwd:fileURLToPath(root),encoding:'utf8',timeout:12000})

test('Audit matches exact occurrences, treats changed wording as loss and never echoes text',()=>{
  const a = make('T1','T2','leave unchanged','T1')
  const b = make('T1','T1','T2','leave changed')
  const report = auditHandoff(a,b)
  assert.deepEqual(report.counts,{kept:2,moved:1,missing:1,added:1,excerpts:0})
  assert.equal(report.clean,false)
  assert.equal(report.rows.find(r=>r.state==='missing').before,3)
  assert.equal(report.rows.find(r=>r.state==='added').after,4)
  assert.doesNotMatch(JSON.stringify(report)+printAudit(report),/T1|leave|changed/)
  assert.equal(auditHandoff(a,make('new','T1','T2','leave unchanged','T1')).clean,true)
  assert.equal(auditHandoff(make('same','same'),make('same')).counts.missing,1)
})

test('Excerpts and malformed input make an audit inconclusive even for identical text',()=>{
  const a = make('abc '.repeat(5000))
  const b = parseText(JSON.stringify(buildPacket(a,{budget:1800})))
  assert.equal(auditHandoff(b,b).counts.excerpts,1)
  assert.equal(auditHandoff(b,b).clean,false)
  const bad = parseText('{"role":"user","content":"first"}\n{"role":')
  assert.equal(auditHandoff(bad,make('first')).clean,false)
})

test('Pinned user turns must fit in full. Unknown, shortened or impossible pins fail closed',()=>{
  const a = make('Goal','critical '+'z'.repeat(230),...Array(70).fill('must preserve '+'x'.repeat(140)),'Finish')
  const opts = {budget:1800,pins:[2,2],next:'Test it.'}
  const b = buildBrief(a,opts)
  assert.ok(b.text.includes(a.users[1]))
  assert.ok(b.text.includes('Finish') && b.text.includes('Test it.'))
  assert.equal(b.items.filter(i=>i.pinned).length,1)
  assert.ok(b.text.length<=1800)
  for (const i of [-1,0,74,1.5]) assert.throws(()=>buildBrief(a,{...opts,pins:[i]}),/one-based/)
  assert.throws(()=>buildBrief(make('x'.repeat(3000)),{budget:1800,pins:[1]}),/cannot fit/)
  assert.throws(()=>buildBrief(make('x'.repeat(26000)),{pins:[1]}),/already an excerpt/)
  assert.doesNotMatch(buildBrief(make('secret=fake token=pretend'),{pins:[1]}).text,/fake|pretend/)
})

test('CLI audit is scriptable. Strict loss is exit 3 and invalid usage is exit 1',()=>{
  const a='examples/messages.json',b='examples/transcript.txt'
  const missed=run('audit',a,b,'--strict','--json')
  assert.equal(missed.status,3,missed.stderr)
  assert.equal(JSON.parse(missed.stdout).counts.missing,2)
  assert.equal(run('audit',a,b).status,0)
  assert.equal(run('audit',a,a,'--strict').status,0)
  assert.equal(run('audit',a,b,'--attach-here').status,1)
  assert.equal(run('demo','--pin','-1').status,1)
  const pinned=run('demo','--from','gemini','--pin','2','--explain')
  assert.equal(pinned.status,0,pinned.stderr)
  assert.match(pinned.stdout,/Turn 2 · pinned/)
  assert.match(pinned.stderr,/constraint · pinned/)
})
