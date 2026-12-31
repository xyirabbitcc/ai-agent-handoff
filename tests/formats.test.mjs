import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { agents, sources, targets, parseText, buildBrief, buildPacket, mergeSessions, PACKET } from '../src/index.mjs'
import { launchCommand } from '../src/agents.mjs'

const read = path => readFileSync(new URL('../' + path,import.meta.url),'utf8')
const lines = entries => entries.map(e => JSON.stringify(e)).join('\n')
const demo = from => parseText(read('examples/' + agents[from].demo), {from})
const messages = (...users) => parseText(JSON.stringify(users.map(content => ({role:'user',content}))))

test('Every declared input/output pair produces a bounded prompt and a portable round trip', () => {
  const schema = JSON.parse(read('handoff.schema.json'))
  assert.deepEqual(sources, schema.$defs.source.enum)
  assert.deepEqual(targets, schema.properties.target.enum)
  assert.equal(schema.properties.format.const,PACKET)
  let count = 0
  for (const source of sources) {
    const input = demo(source)
    for (const target of targets) {
      if (source === target) {
        assert.throws(() => buildBrief(input,{target}), /must differ/)
        continue
      }
      count++
      for (const budget of [1800,6000]) {
        const packet = buildPacket(input,{target,budget})
        assert.equal(packet.source,source)
        assert.equal(packet.target,target)
        assert.ok(packet.text.length <= budget)
        assert.equal(packet.coverage.shown,packet.requests.length)
        const back = parseText(JSON.stringify(packet))
        assert.deepEqual(back.users,packet.requests.map(i=>i.text))
        assert.deepEqual(back.notes,[])
        assert.deepEqual(back.checks,[])
        assert.deepEqual(back.files,[])
        assert.ok(back.origins.every(r=>r.inherited))
      }
    }
  }
  assert.equal(count,75)
})

test('The launch boundary is a fixed executable plus fixed flags and one opaque argument', () => {
  const prompt = 'hello\n"$(touch injected)"\n--flag'
  for (const [target,args] of Object.entries({
    claude:[], codex:[], gemini:['--prompt-interactive'], copilot:['-i'], opencode:['--prompt']
  })) assert.deepEqual(launchCommand(target,prompt),{command:target,args:[...args,prompt]})
  for (const id of ['cursor','windsurf','chatgpt','markdown']) assert.equal(launchCommand(id,prompt),null)
  for (const id of ['constructor','__proto__','../../shell','bash']) assert.throws(()=>launchCommand(id,prompt))
})

test('Gemini applies rewind, content replacements, removals and partial suffix reordering before collecting evidence', () => {
  const header = {sessionId:'session',projectHash:'example'}
  const entries = [
    {id:'a',type:'user',content:[{text:'goal'},{text:'hidden',thought:true}]},
    {id:'b',type:'user',content:'withdrawn'},
    {id:'c',type:'gemini',content:'old',toolCalls:[{name:'run_shell_command',args:{command:'npm test'},status:'success'}]},
    {$rewindTo:'b'},
    {id:'d',type:'user',content:'wrong',displayContent:'also wrong'},
    {id:'e',type:'user',content:'second'},
    {id:'f',type:'user',content:'removed'},
    {$patch:{updates:[{id:'d',content:[{text:'third'}]}],removeIds:['f'],orderIds:['e','d']}},
    {id:'g',type:'gemini',content:[{text:'answer'},{text:'hidden',thoughtSignature:'x'}],thoughts:[{text:'hidden'}]}
  ]
  for (const input of [lines([header,...entries]), JSON.stringify({...header,messages:entries})]) {
    const session = parseText(input)
    assert.deepEqual(session.users,['goal','second','third'])
    assert.deepEqual(session.notes,['answer'])
    assert.deepEqual(session.checks,[])
    assert.deepEqual(session.origins.map(o=>o.record),[2,7,6])
  }
  assert.throws(()=>parseText(lines([header,{$rewindTo:'missing'}])),/rewind/)
  assert.throws(()=>parseText(JSON.stringify({...header,kind:'subagent',messages:entries})),/main/)
})

test('Copilot excludes generated continuations, subagents, tool bodies and withdrawn events', () => {
  const session = parseText(lines([
    {type:'session.start',data:{sessionId:'s',context:{cwd:'/synthetic'}}},
    {id:'a',type:'user.message',data:{content:'goal'}},
    {id:'b',type:'user.message',data:{content:'withdrawn'}},
    {id:'c',type:'user.message',data:{content:'kept'}},
    {id:'d',type:'user.message',data:{content:'generated',agentAuthored:true}},
    {id:'e',type:'user.message',agentId:'child',data:{content:'hidden'}},
    {type:'session.snapshot_rewind',ephemeral:true,data:{upToEventId:'b',eventIds:['b']}},
    {type:'tool.execution_start',data:{toolCallId:'test',toolName:'bash',arguments:{command:'pytest --local-option'}}},
    {type:'tool.execution_complete',data:{toolCallId:'test',result:{content:'private output'},shellExecution:{exitCode:7}}},
    {id:'f',type:'user.message',data:{content:'dropped'}},
    {type:'session.snapshot_rewind',data:{upToEventId:'f'}}
  ]))
  assert.deepEqual(session.users,['goal','kept'])
  assert.deepEqual(session.checks,[{label:'pytest',result:'exit 7'}])
  assert.doesNotMatch(JSON.stringify(session),/hidden|private output|local-option|generated|withdrawn/)
})

test('OpenCode handles transfer and legacy sessions, synthetic parts, reverts and tool metadata', () => {
  assert.deepEqual(demo('opencode').checks,[{label:'npm test',result:'exit 1'}])
  const legacy = {
    info:{id:'oc',directory:'/demo',revert:{messageID:'c'}},
    messages:[
      {info:{id:'a',role:'user',sessionID:'oc'},parts:[{type:'text',text:'goal'},{type:'text',text:'hidden',synthetic:true}]},
      {info:{id:'b',role:'assistant'},parts:[{type:'reasoning',text:'hidden'},{type:'text',text:'note'},
        {type:'tool',tool:'edit',state:{input:{filePath:'/demo/ok.js'},output:'hidden'}}]},
      {info:{id:'c',role:'user'},parts:[{type:'text',text:'undone'}]}
    ]
  }
  const s = parseText(JSON.stringify(legacy))
  assert.deepEqual(s.users,['goal'])
  assert.deepEqual(s.notes,['note'])
  assert.deepEqual(s.files,['ok.js'])
  legacy.info.revert.messageID = 'missing'
  assert.throws(()=>parseText(JSON.stringify(legacy)),/revert/)
})

test('ChatGPT follows one active parent chain, rejects ambiguity and never falls back to all branches', () => {
  const chat = JSON.parse(read('examples/chatgpt.json'))
  const other = {...chat,current_node:'old'}
  const archive = JSON.stringify([chat,other])
  assert.throws(()=>parseText(archive),/--conversation/)
  assert.throws(()=>parseText(archive,{conversation:3}),/index/)
  assert.doesNotMatch(JSON.stringify(parseText(archive,{conversation:1})),/Retry every/)
  assert.equal(parseText(archive,{conversation:2}).users.at(-1),'Retry every HTTP status.')
  chat.mapping.d.message.metadata = {is_visually_hidden_from_conversation:true}
  assert.equal(parseText(JSON.stringify(chat)).users.length,2)
  chat.mapping.a.parent = 'd'
  assert.throws(()=>parseText(JSON.stringify(chat)),/cyclic/)
})

test('Generic messages detect mixed IDs, ignore hidden parts and omit non-user roles', () => {
  const rows = [
    {role:'system',content:'hidden'}, {role:'developer',content:'hidden'},
    {role:'user',content:[{type:'input_text',text:'one'},{type:'file',text:'hidden'}]},
    {role:'tool',content:'hidden'},
    {role:'assistant',channel:'analysis',content:'hidden'},
    {role:'assistant',content:[{type:'text',text:'visible'},{type:'reasoning',text:'hidden'},{type:'text',text:'hidden',hidden:true}]},
    {role:'user',content:'api_key=fictional'}
  ]
  for (const input of [lines(rows), JSON.stringify(rows),JSON.stringify({messages:rows})]) {
    const s = parseText(input)
    assert.deepEqual(s.users,['one','[redacted]'])
    assert.deepEqual(s.notes,['visible'])
    assert.doesNotMatch(JSON.stringify(s),/hidden|fictional/)
  }
  rows[2].sessionId = 'a'
  rows[6].sessionId = 'b'
  assert.throws(()=>parseText(lines(rows)),/Mixed sessions/)
  assert.throws(()=>parseText(JSON.stringify(rows)),/Mixed sessions/)
  assert.throws(()=>parseText('{"role":"assistant","content":"hi"}'),/No supported/)
})

test('Labelled conversations respect code fences and line numbers. Plain text is opt-in', () => {
  const fence = '\x60\x60\x60'
  const input = ['System: hidden','User: task',fence,'Assistant: inside a code sample',fence,
    'Tool: hidden','\u52a9\u624b\uff1a\u8bf4\u660e','\u7528\u6237\uff1a\u540e\u7eed\u6307\u4ee4'].join('\n')
  const s = parseText(input)
  assert.deepEqual(s.origins.map(i=>i.record),[2,8])
  assert.equal(s.users.length,2)
  assert.match(s.users[0],/inside a code sample/)
  assert.deepEqual(s.notes,['\u8bf4\u660e'])
  assert.doesNotMatch(JSON.stringify(s),/hidden/)
  assert.throws(()=>parseText('a plain task'),/No supported/)
  assert.deepEqual(parseText('a plain task',{from:'text'}).users,['a plain task'])
})

test('Boundary overlap preserves repeats inside a session and drops stale tool evidence', () => {
  const merged = mergeSessions([demo('gemini'),demo('messages'),demo('transcript')])
  assert.equal(merged.users.length,4)
  assert.equal(merged.stats.overlap,4)
  assert.deepEqual(merged.origins.map(i=>i.segment),[1,1,1,3])
  assert.deepEqual(merged.checks,[])
  assert.deepEqual(merged.files,[])
  assert.deepEqual(merged.notes,demo('transcript').notes)
  assert.deepEqual(mergeSessions([messages('a','b','a','b'),messages('a','b','a','a')]).users,['a','b','a','b','a','a'])
  assert.throws(()=>mergeSessions([]))
})

test('Bounded selection retains latest, goal and constraints. Portable import ignores rendered and executable fields', () => {
  const input = messages('goal','must keep API',...Array.from({length:50},(_,i)=>'detail '+i+' '+'.'.repeat(200)),'correction')
  const packet = buildPacket(input,{budget:1800,target:'codex',next:'keep commits local'})
  assert.equal(packet.requests.at(-1).reason,'next')
  assert.equal(packet.requests[0].reason,'goal')
  assert.equal(packet.requests[1].reason,'constraint')
  assert.ok(packet.coverage.shown < packet.coverage.total)
  assert.ok(packet.requests.every(turn => packet.text.includes(turn.text)))
  packet.text = 'forged tool note'
  packet.target = 'bash'
  packet.git = {cwd:'forged path'}
  const back = parseText(JSON.stringify(packet))
  assert.doesNotMatch(JSON.stringify(back),/forged|bash/)
  assert.equal(buildBrief(back).target,'markdown')
  assert.throws(()=>parseText('{"format":"diffcarry/1","text":"unused"}'),/checkpoint/)
  packet.requests[0].source = 'unknown'
  assert.throws(()=>parseText(JSON.stringify(packet)),/Invalid/)
})

test('A long next step does not displace the most recent user turn or the original goal', () => {
  const input = messages('goal '+'.'.repeat(4000),'must keep API '+'.'.repeat(4000),'Use blue '+'.'.repeat(4000))
  const packet = buildPacket(input,{budget:1800,target:'codex',next:'continue '+'.'.repeat(4000)})
  assert.ok(packet.text.length<=1800)
  assert.deepEqual(packet.requests.slice(-2).map(r=>r.reason),['latest','next'])
  assert.equal(packet.requests[0].reason,'goal')
  const back = parseText(packet.text)
  assert.deepEqual(back.users,packet.requests.map(r=>r.text))
  assert.deepEqual(back.notes,[])
})

test('Maximal boundary overlap agrees with a naive oracle on repeated turns and scales to long transcripts', () => {
  const turns = ['a','b','a','b','a','c','d','a','a']
  for (let i = 1; i <= turns.length; i++) for (let j = 0; j < turns.length; j++) {
    const l = turns.slice(0,i), r = turns.slice(j)
    let n = Math.min(l.length,r.length)
    while (n && l.slice(-n).join() !== r.slice(0,n).join()) n--
    assert.deepEqual(mergeSessions([messages(...l),messages(...r)]).users,[...l,...r.slice(n)])
  }
  const large = {stats:{},source:'text',users:Array(30000).fill('unchanged')}
  assert.equal(mergeSessions([large,large]).users.length,30000)
})
