import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseText, sensitive, scrub, MARK } from '../src/session.mjs'
import { buildBrief } from '../src/brief.mjs'
import { demoGit } from '../src/demo.mjs'

const parse = (...records) => parseText(records.map(x => JSON.stringify(x)).join('\n'))
const codex = (text, role = 'user') => ({ type:'response_item', payload:{type:'message',role,content:[{type:'input_text',text}]} })
const claude = (content, type = 'user') => ({type, message:{role:type,content}})
const event = (type,message) => ({ type:'event_msg', payload:{type,message} })
const example = name => parseText(readFileSync(new URL('../examples/' + name + '.jsonl', import.meta.url),'utf8'))

test('Codex extracts edits, check exit status and later requests', () => {
  const s = example('codex')
  assert.deepEqual(s.files,['ui/search.ts','ui/search.worker.ts'])
  assert.deepEqual(s.checks,[{label:'node --test',result:'exit 0'}])
  assert.match(s.users.at(-1),/out-of-order/)
})
test('Claude separates tool errors from user feedback and excludes tool output', () => {
  const s = example('claude')
  assert.deepEqual(s.files,['src/checkout.ts','test/checkout.test.ts'])
  assert.equal(s.checks[0].result,'tool error')
  assert.equal(s.users.length,3)
  assert.doesNotMatch(JSON.stringify(s),/42 lines|File changed/)
})
test('Codex desktop structured answers survive while environment and developer text stay out', () => {
  const a = JSON.stringify([{questionItemId:JSON.stringify(['id',0,'Pick a language']),answer:'\u4e2d\u6587'}])
  const s = parse(codex('<environment_context>hidden</environment_context>'),codex('hidden','developer'),
    codex('goal'), codex('<send_user_message_question_reply>\n'+a+'\n</send_user_message_question_reply>'))
  assert.deepEqual(s.users,['goal','Pick a language\n→ \u4e2d\u6587'])
})
test('Codex dual streams do not duplicate text and event-only sessions work', () => {
  const s = parse(event('user_message','run'),codex('run'),event('agent_message','ok'))
  assert.deepEqual(s.users,['run'])
  assert.deepEqual(s.notes,['ok'])
  assert.deepEqual(parse(event('user_message','start')).users,['start'])
})
test('No hidden reasoning, tool result bodies, side chains, metadata or base64', () => {
  const s = parse(claude('goal'),claude([{type:'thinking',thinking:'secret-1'},{type:'text',text:'ready'}],'assistant'),
    claude([{type:'tool_result',content:'secret-2'},{type:'image',source:{data:'secret-3'}}]),
    {...claude('secret-4'),isSidechain:true},{...claude('secret-5'),isMeta:true},claude('<system-reminder>secret-6'))
  assert.deepEqual(s.notes,['ready'])
  assert.doesNotMatch(JSON.stringify(s), /secret-/)
})
test('Arguments and compound commands never appear as test names', () => {
  const use = command => claude([{type:'tool_use',id:command,name:'Bash',input:{command}}],'assistant')
  const s = parse(claude('do it'),use('pytest --quiet private-argument'),use('npm test && echo evil'),use('cat file'))
  assert.deepEqual(s.checks,[{label:'pytest',result:'unknown'}])
  assert.doesNotMatch(JSON.stringify(s),/private-argument|evil/)
})
test('Known credential forms, ANSI escapes, home names and header values are masked', () => {
  const text = ['API_KEY="fake words"', 'Authorization: Bearer pretend', 'ghp_abcdefghijklmnopqrst',
    'https://login:pass@host.local', '/Users/Example/path','sk-abcdefghijklmno', '\u5bc6\u7801=\u6837\u4f8b',
    '-----BEGIN OPENSSH PRIVATE KEY-----\nprivate-data\n-----END OPENSSH PRIVATE KEY-----', '\x1b[33mhello\x1b[0m'].join('\n')
  const output = scrub(text)
  assert.doesNotMatch(output,/fake|pretend|ghp_|Example|login|abcdefgh|\u6837\u4f8b|private-data|\x1b/)
  assert.match(output,/hello/)
  assert.match(output,/host.local/)
})
test('Sensitive paths are suppressed on both platforms', () => {
  for (const path of ['.env','tmp/.env.production','.ssh/id_rsa','src\\secrets\\key','private.pem','foo.carry.json','.npmrc','auth.json']) assert.ok(sensitive(path),path)
  assert.equal(sensitive('src/search.ts'),false)
})
test('Malformed tails are counted, empty and mixed inputs fail closed', () => {
  const s = parseText(JSON.stringify(codex('hi'))+'\n{"incom')
  assert.equal(s.stats.invalid,1)
  assert.throws(() => parseText('{"unrelated":true}'),/No supported/)
  assert.throws(() => parse(claude('hey'),codex('hi')),/Mixed/)
  assert.throws(() => parse({...claude('a'),sessionId:'a'},{...claude('b'),sessionId:'b'}),/Mixed/)
})
test('Round trips keep corrections and discard stale assistant and worktree details', () => {
  const s = example('claude')
  const first = buildBrief(s,{git:demoGit('claude'),next:'Now review\nand report.'})
  const followup = parse(codex(first.text),codex('Do not merge.'))
  assert.deepEqual(followup.users,[...s.users,'Now review\nand report.','Do not merge.'])
  const second = buildBrief(followup,{lang:'zh'})
  assert.equal(second.text.split(MARK).length,2)
  assert.doesNotMatch(second.text,/checkout\.ts|97efb9a|debounce/)
  assert.match(second.text,/latest/)
})
test('Long sessions prioritize the goal and latest correction under a hard budget', () => {
  const s = example('claude')
  s.users = ['ORIGINAL '+ '🪐'.repeat(900), ...Array.from({length:1000},(_,i) => 'try again '+i),'KEEP THIS instead.\n'+'😀\n'.repeat(400)+'LAST WORD']
  s.notes = ['a'.repeat(6000),'b'.repeat(6000)]
  s.files = ['a'.repeat(300)]
  s.checks = Array(6).fill({label:'python -m pytest',result:'tool error'})
  for (const budget of [1800,2000,4200,6000,24000]) {
    const b = buildBrief(s,{budget,git:demoGit('claude')})
    assert.ok(b.text.length <= budget)
    assert.match(b.text,/ORIGINAL/)
    assert.match(b.text,/KEEP THIS/)
    assert.match(b.text,/LAST WORD/)
    assert.doesNotMatch(b.text,/[\uD800-\uDFFF]/u)
  }
})
test('Only explicit categories are included and additional requests are scrubbed', () => {
  const b = buildBrief(example('claude'),{includeFiles:false,includeChecks:false,includeNotes:false,next:'api_key=fake',git:demoGit('claude')})
  assert.doesNotMatch(b.text,/checkout\.ts|debounce|npm test|fake|97efb9a/)
  assert.match(b.text,/redacted/)
  assert.throws(() => buildBrief(example('codex'),{budget:10}),/Budget/)
})
