import test from 'node:test'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { realpathSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, statSync, symlinkSync } from 'node:fs'
import { spawnSync, execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { compare, snapshot, sameProject } from '../src/worktree.mjs'
import { discover, select } from '../src/discover.mjs'

const bin = fileURLToPath(new URL('../bin/diffcarry.mjs', import.meta.url))
function fixture(t) {
  const top = realpathSync(mkdtempSync(join(tmpdir(),'diffcarry-test-')))
  t.after(() => rmSync(top, { recursive:true, force:true }))
  const cwd = join(top,'app')
  const env = { ...process.env, CODEX_HOME:join(top,'.codex'), CLAUDE_CONFIG_DIR:join(top,'.claude'),
    COPILOT_HOME:join(top,'.copilot'), GEMINI_CLI_HOME:top }
  const write = (p,s) => { mkdirSync(dirname(p),{recursive:true}); writeFileSync(p,s) }
  const git = (...args) => execFileSync('git',args,{cwd,encoding:'utf8'})
  const cli = (...args) => spawnSync(process.execPath,[bin,...args],{cwd,env,encoding:'utf8',timeout:15000})
  const edit = text => write(join(cwd,'src','price item.js'),text)
  const session = (id,project = cwd, msg = 'test the cart') => {
    const file = join(env.CODEX_HOME,'sessions','2026','01','02',id+'.jsonl')
    write(file,[{type:'session_meta',payload:{cwd:project,id}},
      { type:'event_msg',payload:{type:'user_message',message:msg} }].map(v => JSON.stringify(v)).join('\n')+'\n')
    return file
  }
  edit('one\n')
  git('init','-q','-b','main')
  git('add','src')
  git('-c','user.name=Tests','-c','user.email=test@example.invalid','-c','commit.gpgsign=false','commit','-qm','seed')
  const codex = session('aa1234')
  const claude = join(env.CLAUDE_CONFIG_DIR,'projects','-app','bb1234.jsonl')
  write(claude,JSON.stringify({type:'user',cwd,sessionId:'bb1234',message:{role:'user',content:'fix the search'}})+'\n')
  return {top,cwd,env,write,git,cli,edit,session,codex,claude}
}
test('Discovery limits matches to this worktree, finds subfolders and skips ambiguous sessions', t => {
  const {top,cwd,env,session} = fixture(t)
  session('aa5555',join(cwd,'src'))
  session('unrelated',top)
  const list = discover(cwd,undefined,env)
  assert.deepEqual(list.map(s=>s.id).sort(),['aa1234','aa5555','bb1234'])
  assert.throws(()=>select(list,'aa'),/Multiple/)
  assert.equal(select(list,'aa5').id,'aa5555')
  assert.ok(sameProject(cwd,join(cwd,'src')))
  assert.equal(sameProject(cwd,top),false)
})
test('Snapshots detect an edit even when the same path, status and numstat persist', t => {
  const {cwd,edit} = fixture(t)
  edit('two\n')
  const before = snapshot(cwd)
  edit('six\n')
  const now = snapshot(cwd)
  assert.equal(before.files[0].delta,'+1 -1')
  assert.equal(now.files[0].delta,before.files[0].delta)
  assert.deepEqual(compare(before,now),['Changed again: src/price item.js'])
})
test('Staging, branch changes, new untracked files, and deletion are independent signals', t => {
  const {cwd,git,edit,write} = fixture(t)
  const before = snapshot(cwd)
  edit('new\n')
  git('add','src')
  git('checkout','-qb','feature')
  write(join(cwd,'tests','price.js'),'test')
  const after = snapshot(cwd)
  const changes = compare(before,after)
  assert.ok(changes.includes('Staged changes differ'))
  assert.ok(changes.includes('Branch changed'))
  assert.ok(changes.includes('New change: tests/price.js'))
  rmSync(join(cwd,'tests','price.js'))
  assert.ok(compare(after,snapshot(cwd)).includes('No longer dirty: tests/price.js'))
})
test('Sensitive filenames stay hidden. Symlinks are never followed for their content', t => {
  const {cwd,top,write} = fixture(t)
  write(join(cwd,'.env.local'),'private data')
  write(join(cwd,'access.pem'),'secret')
  write(join(top,'external.txt'),'external data')
  if (process.platform !== 'win32') symlinkSync(join(top,'external.txt'),join(cwd,'link'))
  const s = snapshot(cwd)
  assert.equal(s.hidden,2)
  assert.doesNotMatch(JSON.stringify(s),/\.env|access\.pem|external data|external\.txt|private data/)
  write(join(top,'external.txt'),'new data')
  assert.deepEqual(compare(s,snapshot(cwd)),[])
})
test('Both directions select the other CLI. Non-interactive use never launches a model', t => {
  const {cli} = fixture(t)
  for (const [agent,request] of [['claude','test the cart'],['codex','fix the search']]) {
    const r = cli('to',agent)
    assert.equal(r.status,0,r.stderr)
    assert.match(r.stderr,/Preview only/)
    assert.ok(r.stdout.includes(request))
  }
  assert.equal(cli('to','claude','--from','claude').status,1)
  assert.equal(cli('preview').status,1)
  assert.equal(cli('preview','--session','bb').status,0)
})
test('Checkpoint is exclusive, private, and refuses a stale resume or a new branch', t => {
  const {cwd,cli,edit} = fixture(t)
  const file = join(cwd,'test.carry.json')
  edit('two\n')
  assert.equal(cli('save',file,'--from','codex').status,0)
  if (process.platform !== 'win32') assert.equal(statSync(file).mode & 0o077,0)
  assert.equal(cli('save',file,'--from','codex').status,1)
  assert.equal(cli('check',file).status,0)
  assert.equal(cli('resume',file,'--print').status,0)
  edit('six\n')
  assert.equal(cli('check',file).status,2)
  const r = cli('resume',file)
  assert.equal(r.status,2)
  assert.match(r.stderr,/Changed again/)
  assert.equal(r.stdout,'')
})
test('Foreign sessions require a text-only import', t => {
  const {cli,session,top} = fixture(t)
  const path = session('elsewhere',top)
  assert.equal(cli('preview','--file',path).status,1)
  const r = cli('preview','--file',path,'--no-git')
  assert.equal(r.status,0,r.stderr)
  assert.doesNotMatch(r.stdout,/Git snapshot/)
})
test('Generated HTML escapes text, removes absolute metadata and honors exclusions', t => {
  const {cli,session,top,cwd} = fixture(t)
  const path = session('unsafe',cwd,'</script><img src=x> api_key=pretend')
  const report = join(top,'report.html')
  const r = cli('preview','--html',report,'--file',path,'--no-git')
  assert.equal(r.status,0,r.stderr)
  const html = readFileSync(report,'utf8')
  assert.equal(html.split('</script>').length,2)
  assert.ok(html.includes('\\u003c/script\\u003e'))
  assert.ok(!html.includes(top))
  assert.ok(!html.includes('pretend'))
  assert.equal(cli('preview','--html',report,'--file',path).status,1)
})

test('Project discovery includes Gemini headers and Copilot events with strict project matching', t => {
  const {top,cwd,env,write,cli} = fixture(t)
  const gemini = (id,path) => {
    const file = join(top,'.gemini','tmp','slug','chats','session-'+id+'.jsonl')
    write(file,JSON.stringify({sessionId:id,projectHash:createHash('sha256').update(path).digest('hex')})+
      '\n'+JSON.stringify({id:'a',type:'user',content:'fix retry'})+'\n')
    return file
  }
  const copilot = (id,dir) => write(join(env.COPILOT_HOME,'session-state',id,'events.jsonl'),
    JSON.stringify({type:'session.start',data:{sessionId:id,context:{cwd:dir}}})+'\n'+
    JSON.stringify({type:'user.message',data:{content:'test retry'}})+'\n')
  gemini('gem-1',cwd)
  const foreign = gemini('gem-2',top)
  copilot('co-1',cwd)
  copilot('co-2',top)
  assert.deepEqual(discover(cwd,'gemini',env).map(x=>x.id),['gem-1'])
  assert.deepEqual(discover(cwd,'copilot',env).map(x=>x.id),['co-1'])
  assert.equal(cli('preview','--file',foreign,'--attach-here').status,1)
  for (const from of ['gemini','copilot']) {
    const result = cli('to','opencode','--from',from,'--json')
    assert.equal(result.status,0,result.stderr)
    const packet = JSON.parse(result.stdout)
    assert.equal(packet.source,from)
    assert.equal(packet.target,'opencode')
    assert.match(packet.text,/Git snapshot/)
  }
})

test('Unbound imports never collect Git implicitly. Explicit attachment supports new checkpoint targets', t => {
  const {top,write,cli} = fixture(t)
  const file = join(top,'history.json')
  const checkpoint = join(top,'bound.carry.json')
  write(file,JSON.stringify([{role:'user',content:'design a header'}]))
  const text = cli('to','cursor','--file',file)
  assert.equal(text.status,0,text.stderr)
  assert.match(text.stderr,/Paste/)
  assert.doesNotMatch(text.stdout,/Git snapshot|worktree/)
  assert.equal(cli('save',checkpoint,'--file',file).status,1)
  const save = cli('save',checkpoint,'--file',file,'--to','opencode','--attach-here')
  assert.equal(save.status,0,save.stderr)
  const r = cli('resume',checkpoint,'--print')
  assert.equal(r.status,0,r.stderr)
  assert.match(r.stdout,/Messages → OpenCode/)
  assert.match(r.stdout,/Git snapshot/)
})

test('A stdin pipeline can merge files, explain selection and re-import JSON without launching', t => {
  const {cwd,top,env,write,cli} = fixture(t)
  const file = join(top,'early.txt')
  write(file,'User: first\nAssistant: stale note\nUser: second')
  const r = spawnSync(process.execPath,[bin,'to','gemini','--file',file,'--file','-','--json','--explain'],
    {cwd,env,input:'{"role":"user","content":"second"}\n{"role":"user","content":"third"}',encoding:'utf8',timeout:15000})
  assert.equal(r.status,0,r.stderr)
  const packet = JSON.parse(r.stdout)
  assert.equal(packet.coverage.overlap,1)
  assert.match(r.stderr,/messages 2\/2  latest/)
  assert.doesNotMatch(r.stderr,/first|second|third/)
  assert.doesNotMatch(r.stdout,/stale note/)
  assert.deepEqual(packet.requests.map(x=>x.text),['first','second','third'])
  const exported = join(top,'relay.json')
  write(exported,r.stdout)
  const next = cli('preview','--file',exported,'--to','windsurf','--json')
  assert.equal(next.status,0,next.stderr)
  assert.deepEqual(JSON.parse(next.stdout).requests.map(x=>x.text),['first','second','third'])
  assert.equal(cli('to','__proto__','--file',file).status,1)
  assert.equal(cli('to','chatgpt','--file',file,'--copy','--json').status,1)
})
