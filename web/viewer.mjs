// Bundled with the shared parser and formatter by scripts/build.mjs.
const localReport = null
const $ = id => document.getElementById(id)
const words = {
    share:'Copy demo link',shared:'Example link copied. Your edits and imports stay private.',guide:'CLI guide',
    paste:'Paste text',open:'Open files',route:'From → To',include:'Include in prompt',
    requests:'User requests',files:'Files & Git state',checks:'Recorded checks',notes:'Assistant notes',
    budget:'Character limit',next:'Next step',optional:'Optional',rich:'Preview',copy:'Copy prompt',
    foot:'Processed on this device. Check for sensitive details before sharing.',locate:'Where are my sessions?',
    dropzone:'Drop one or more sessions',sample:'Example',swap:'Switch example',reset:'Load example',edit:'Select',
    placeholder:'e.g. Start with the failing test. Keep the API unchanged.',download:'Download Markdown',close:'Close',
    copied:'Prompt copied',failed:'Copy manually from the Markdown tab.',
    guide1:'With Node.js 20 or newer, run npm link in the cloned ai-agent-handoff folder. Open a terminal in your own project.',
    guide2:'Choose the destination. Review the prompt and type yes to open its CLI. The prompt becomes a process argument and the CLI may send it to its provider.',
    guide3:'Default session folders and supported exports. Use the folder picker shortcut ⌘⇧G on macOS or paste the path into your file manager.',
    guide4:'A dropped transcript has no live Git state. Generate a private report with the CLI to include a snapshot. The report includes the selected categories, even text outside the preview budget.',
    choose:'Select user requests',done:'Apply selection',one:'Keep at least one request.',bad:'Choose JSON, JSONL, Markdown or text. Maximum 32 MiB in total.',
    invalid:'No supported user messages. For a plain task, paste the text and choose the single request option.',short:'shortened',synthetic:'Example data',report:'Local report',
    remove:'Leaving this session will clear the current selection and next step. Continue?',load:'Loading session…',status:'Review before sharing',
    pasteHint:'Paste a role-labelled conversation or JSON export. For a task without labels, tick the box below.',
    plain:'Treat everything as one user request, including any quoted material.', apply:'Review handoff',copyJSON:'Copy JSON',
    source:'Example source', target:'Destination', fromText:'Pasted text', latest:'Latest request', goal:'Original goal',
    constraint:'Possible constraint', recent:'Recent request', nextLabel:'Next step',record:'record', file:'file',packet:'Download JSON',
    order:'Arrange files from oldest to newest. Only the last session supplies assistant notes and tool records.',
    merge:'Merge sessions', orderTitle:'Set the session order', merged:'files', overlap:'duplicates removed',
    conversation:'This export contains several chats. Pick a conversation number from 1 to ',
    chatSample:'User: Keep the API unchanged.\nAssistant: I added a retry.\nUser: Only retry network errors.',
    loc:'For other apps, paste a chat with User: and Assistant: labels or a JSON array of role/content messages. ChatGPT mapping exports and OpenCode session exports also work.'

}
const paths = {
  pin:'M14 3l7 7-3 1-4 4-1 5-9-9 5-1 4-4 1-3M9 15l-6 6',
  moon:'M20 15A9 9 0 0 1 9 4 9 9 0 1 0 20 15Z',
  sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0',
  star:'M12 2l3 6.5 7 1-5 5 1.2 7L12 18l-6.2 3.5 1.2-7-5-5 7-1z',
  link:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
  term:'M4 6l6 6-6 6m9 0h7', swap:'M3 8h17l-4-4M21 16H4l4 4',arrow:'M3 12h17m-6-6 6 6-6 6',
  file:'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h5',folder:'M2 19V5a1 1 0 0 1 1-1h6l3 3h8a1 1 0 0 1 1 1v2M2 20l3-9h17l-3 9z',
  chat:'M21 15a3 3 0 0 1-3 3H9l-6 3V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3zM8 9h8m-8 4h5',
  shield:'M12 2L4 5v6q0 7 8 11 8-4 8-11V5zM8.5 11.5l2.5 2.5 4.8-5',
  branch:'M6 3v12M9 18q9 0 9-9M9 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  test:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0m-13 0 3 3 5-6',
  bot:'M8 7h8a4 4 0 0 1 4 4v8H4v-8a4 4 0 0 1 4-4M12 3v4M2 12v3m20-3v3M9 12v2m6-2v2',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3', download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  copy:'M9 9h11v12H9zM15 6V3H4v12h2', x:'M6 6l12 12M18 6 6 18'
}
function tag(name, cls = '', text = '') {
  const node = document.createElement(name)
  node.className = cls
  node.textContent = text
  return node
}
function icon(name, size = 16) {
  const i = tag('i')
  i.setAttribute('aria-hidden','true')
  // Geometry is fixed. Transcript text is only written with textContent.
  i.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${paths[name]}"/></svg>`
  return i
}
function agent(node, source) {
  const glyph = tag('i')
  glyph.innerHTML = source === 'claude'
    ? '<svg width="35" height="35" viewBox="0 0 36 36" fill="none" stroke="#d77550" stroke-width="3.5" stroke-linecap="round">' +
      Array.from({length:12},(_,i) => `<path d="M18 18v-${i%3===0?15:13.5}" transform="rotate(${i*30+7} 18 18)"/>`).join('') + '</svg>'
    : '<svg width="35" height="35" viewBox="0 0 36 36" fill="none"><path d="M12 30a9 9 0 0 1-3-17.5A10 10 0 0 1 28.2 15 7.6 7.6 0 0 1 27 30Z" fill="#e5efff" stroke="#2675eb" stroke-width="2.9" stroke-linejoin="round"/><path d="M11 17l4 4-4 4m8-1h5" stroke="#2675eb" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  if (!['claude','codex'].includes(source)) {
    const [mark,tone,bg] = ({
      gemini:['✦','#3169ed','#e3edff'], copilot:['GH','#612ec3','#efe9ff'], opencode:['OC','#323441','#e8eaf2'],
      chatgpt:['◎','#187761','#def4ee'],cursor:['◆','#303346','#e7e9ef'],windsurf:['W','#11746a','#d5f6f2'],
      markdown:['M↓','#4a5282','#e6eaff'],messages:['{}','#ae601e','#ffeedc'],text:['T','#846029','#fbf0dc'],
      transcript:['¶','#34568e','#e6effe']
    })[source]
    glyph.className = 'symbol'
    glyph.style.setProperty('--tone',tone)
    glyph.style.setProperty('--surface',bg)
    glyph.textContent = mark
  }
  const input = node.id === 'from'
  const menu = tag('select')
  menu.id = input ? 'source' : 'destination'
  menu.setAttribute('aria-label', t(input ? 'source' : 'target'))
  for (const id of input ? sources : targets.filter(id => id !== session.source)) {
    menu.append(new Option(names[id],id,false,id === source))
  }
  menu.disabled = input && !sample
  menu.onchange = () => {
    if (input) {
      if ($('next').value && !confirm(t('remove'))) { menu.value = source; return }
      example(menu.value, targetId)
    } else {
      targetId = menu.value
      routes()
      render()
    }
  }
  node.replaceChildren(glyph, tag('span','',names[source]),menu)
}
const params = new URLSearchParams(location.search)
let session, git, sample, chosen, promptText, mode = 'rich', currentName, toastTimer, targetId
function routes() {
  agent($('from'), session.source)
  agent($('to'), targetId)
  const reversible = sample && sources.includes(targetId) && targets.includes(session.source)
  $('reverse').disabled = !reversible
  $('reverse').replaceChildren(icon(reversible ? 'swap' : 'arrow'))
}
const t = key => words[key]
const number = value => value.toLocaleString('en-US')
function toast(s) {
  clearTimeout(toastTimer)
  $('toast').textContent = s
  $('toast').hidden = false
  toastTimer = setTimeout(() => { $('toast').hidden = true }, 3300)
}
let pins = new Set(), baseline = null, sampleLoss = false
function refreshRoute() {
  $('share').hidden = !sample
  $('example').textContent = sample ? 'Next example' : 'Load example'
  $('demoTag').textContent = sample ? 'Sample data' : 'Local import'
  const count = session.stats.segments || 1
  $('name').textContent = count > 1 ? count + ' files · ' + session.stats.overlap + ' duplicates removed' :
    currentName === '-' ? 'Pasted chat' : currentName || 'Private report'
  $('name').title = $('name').textContent
  routes()
  render()
}
function load(data, name, demo = false, state = null, options = {}) {
  session = data
  currentName = name
  git = state
  sample = demo
  chosen = session.users.map(() => true)
  targetId = targets.includes(options.target) && session.source !== options.target ? options.target : other(session.source)
  mode = 'rich'
  $('budget').value = options.budget || 6000
  $('next').value = options.next || ''
  for (const id of ['files','notes','checks']) {
    const available = session[id].length > 0 || (id === 'files' && !!git)
    $(id).disabled = !available
    $(id).checked = available && options['include' + id[0].toUpperCase() + id.slice(1)] !== false
  }
  baseline = null
  sampleLoss = false
  pins = new Set((options.pins || []).map(n => n - 1))
  refreshRoute()
  $('paper').scrollTop = 0
}
function example(source, target) {
  load(parseText(examples[source], {from:source}), agents[source].demo, true, demoGit(source), {target})
}
function action(text, fn, cls = 'text') {
  const button = tag('button',cls,text)
  button.onclick = fn
  return button
}
function togglePin(i) {
  if (pins.has(i)) pins.delete(i)
  else { pins.add(i); chosen[i] = true }
  render()
}
function pinButton(i) {
  const active = pins.has(i)
  const label = (active ? 'Unpin' : 'Pin') + ' request ' + (i+1)
  const btn = action('',()=>togglePin(i),'pin')
  btn.title = label
  btn.setAttribute('aria-label',label)
  btn.setAttribute('aria-pressed',String(active))
  btn.append(icon('pin',15))
  return btn
}
function renderAudit(paper, selected, b, comparison) {
  const {counts, rows} = comparison
  const source = baseline || session
  const title = tag('div','paper-title','Request audit')
  title.append(action(baseline ? 'Use original chat' : 'Compare with file',()=>{
    if (baseline) { baseline = null; render() }
    else $('baseline').click()
  }))
  paper.append(title,tag('p','instructions',baseline ?
    'Comparing an imported baseline against this brief. Only the reviewed brief is exported.' :
    'Compare the full input with the outgoing brief. Excluded text is shown here for review only.'))
  const grid = tag('div','metrics')
  for (const [label,count] of Object.entries(counts)) {
    const el = tag('div',count && ['missing','moved','excerpts'].includes(label) ? 'warn' : '')
    el.append(tag('b','',count),tag('small','',label))
    grid.append(el)
  }
  paper.append(grid)
  if (comparison.invalid) paper.append(tag('p','warning',comparison.invalid + ' unreadable records. Review the original.'))
  if (!baseline && sample && !counts.missing && session.users.length > 1) {
    paper.append(action('Try dropping request 2',()=>{ pins.delete(1);chosen[1]=false;sampleLoss=true;render() }))
  }
  const priority = { missing:0, moved:1, added:2, kept:3 }
  const sorted = [...rows].sort((a,b)=>priority[a.state]-priority[b.state])
  let limit = 0
  const list = tag('div','audit-list')
  const more = action('Show more',append)
  function append() {
    for (const row of sorted.slice(limit,limit+60)) {
      const i = row.before - 1
      const text = row.before ? source.users[i] : b.items[row.after - 1].text
      const line = tag('div','audit-row ' + row.state)
      const meta = tag('div','audit-meta')
      meta.append(tag('strong','',row.state + (row.excerpt ? ' · excerpt' : '')),
        tag('span','', (row.before ? '#' + row.before : '—') + ' → ' + (row.after ? '#' + row.after : '—')))
      if (row.state === 'missing' && !baseline) {
        if (!chosen[i]) meta.append(action('Restore',()=>{ chosen[i] = true; sampleLoss=false; render() }))
        else if (!session.origins?.[i]?.truncated && !pins.has(i)) meta.append(action('Pin in full',()=>togglePin(i)))
      }
      line.append(meta,tag('p','',excerpt(text,500)))
      list.append(line)
    }
    limit += 60
    more.hidden = limit >= sorted.length
  }
  append()
  paper.append(list,more,tag('p','instructions','Exact matches after masking. An edit appears as one missing and one added request. Review wording before removing a constraint.'))
}

function preview(text, items, selected, report) {
  const paper = $('paper')
  const scroll = paper.scrollTop
  paper.replaceChildren()
  const title = tag('div','paper-title')
  title.append(names[session.source],icon('arrow',19),names[targetId])
  const status = action('',()=>{ mode='audit';render();paper.scrollTop=0 },report.clean ? 'coverage ok' : 'coverage')
  status.append(icon(report.clean ? 'test' : 'shield',14),report.clean ? 'All requests retained' : 'Review changes')
  title.append(status)
  paper.append(title)
  const head = tag('h3')
  head.append(icon('chat',15),'User requests',tag('small','',items.length + ' of ' + (session.users.length + Number(!!$('next').value.trim()))))
  paper.append(head)
  for (const item of items) {
    const i = selected[item.i]
    const row = tag('div','turn' + (['latest','next'].includes(item.reason) ? ' latest' : '') + (item.pinned ? ' locked' : ''))
    const body = tag('div','turn-body')
    const meta = tag('div','origin')
    const position = i == null ? 'Manual input' : names[item.source] + ' · ' +
      (session.stats.segments > 1 ? 'file ' + item.segment + ' · ' : '') + 'record ' + item.record
    meta.append(tag('strong','',t(item.reason === 'next' ? 'nextLabel' : item.reason)),tag('span','',position))
    if (item.shortened || item.pinned) meta.append(tag('em','',item.pinned ? 'Pinned' : 'Excerpt'))
    body.append(meta,tag('span','',item.text))
    row.append(tag('b','',String((i ?? session.users.length)+1).padStart(2,'0')),body)
    if (i != null) row.append(pinButton(i))
    paper.append(row)
  }
  const extra = text.split('<!-- /requests -->')[1].trim()
  for (const part of extra ? extra.split(/\n\n(?=## |Edit targets)/) : []) {
    const [first,...rest] = part.split('\n')
    const content = rest.join('\n')
    const kind = /Git|^Edit targets/.test(first) ? 'branch' : /checks/.test(first) ? 'test' : 'bot'
    const head = tag('h3')
    const label = first.replace(/^## /,'')
    const suffix = label.match(/\s*\(.+$/)?.[0] || ''
    head.append(icon(kind,15),label.slice(0,label.length - suffix.length))
    if (suffix) head.append(tag('small','',suffix))
    paper.append(head)
    if (kind === 'branch') {
      for (const line of rest) {
        const match = line.match(/^    (..)\s{2}(.+?)(?:  (\+\d+) (-\d+))?$/)
        if (!match) { paper.append(tag('div','note',line.trim())); continue }
        const row = tag('div','path')
        row.append(tag('b','',match[1]),match[2])
        if (match[3]) row.append(tag('span','',match[3]),tag('em','',match[4]))
        paper.append(row)
      }
    } else if (kind === 'test') {
      for (const check of content.split(' · ')) paper.append(tag('span',/exit 0|tool OK/.test(check) ? 'check ok' : 'check',check))
    } else paper.append(tag('p','note',content.replace(/^> /gm,'')))
  }
  paper.append(tag('p','instructions',text.split('\n')[2]))
  paper.scrollTop = scroll
}
function render() {
  const budget = Number($('budget').value)
  $('cap').textContent = number(budget)
  $('budget').style.setProperty('--value', (budget-1800)/222 + '%')
  const selected = session.users.map((_,i)=>i).filter(i=>chosen[i])
  const model = { ...session, users:selected.map(i=>session.users[i]), origins:selected.map(i=>session.origins?.[i]) }
  const opts = { budget, git, target:targetId, next:$('next').value, pins:selected.flatMap((i,n)=>pins.has(i)?[n+1]:[]),
    includeFiles:$('files').checked, includeNotes:$('notes').checked, includeChecks:$('checks').checked }
  $('edit').textContent = 'Select ' + selected.length + '/' + session.users.length
  for (const id of ['rich','raw','json','audit']) $(id).setAttribute('aria-pressed',String(mode === id))
  const paper = $('paper')
  let b
  try { b = buildBrief(model,opts) }
  catch(error) {
    promptText = ''
    $('copy').disabled = $('download').disabled = true
    paper.replaceChildren(tag('h3','','Review pinned requests'),tag('p','warning',error.message),
      action('Clear pins',()=>{ pins.clear(); render() }))
    $('issueCount').textContent = '!'
    $('length').textContent = 'Export blocked'
    $('masks').replaceChildren()
    return
  }
  const after = { users:b.items.map(i=>i.text), origins:b.items.map(i=>({truncated:i.shortened})) }
  const report = auditHandoff(baseline || session,after)
  $('issueCount').textContent = report.clean ? '' : String(report.rows.filter(r=>r.excerpt||['missing','moved'].includes(r.state)).length+report.invalid)
  $('copy').disabled = $('download').disabled = false
  promptText = mode === 'json' ? JSON.stringify(buildPacket(model,opts),null,2) : b.text
  const copyLabel = mode === 'json' ? 'Copy JSON' : 'Copy prompt'
  $('copy').querySelector('span').textContent = copyLabel
  $('copy').setAttribute('aria-label',copyLabel)
  $('download').title = mode === 'json' ? 'Download JSON' : 'Download Markdown'
  $('download').setAttribute('aria-label',$('download').title)
  $('length').textContent = number(b.text.length) + ' / ' + number(budget) + ' chars' + (pins.size ? ' · ' + pins.size + ' pinned' : '')
  $('masks').replaceChildren(icon('shield',14),b.masks + ' masked' + (session.stats.invalid ? ' · ' + session.stats.invalid + ' invalid records' : ''))
  const scroll = paper.scrollTop
  if (mode === 'rich') preview(promptText,b.items,selected,report)
  else if (mode === 'audit') { paper.replaceChildren(); renderAudit(paper,selected,b,report) }
  else paper.replaceChildren(tag('pre','',promptText))
  paper.scrollTop = scroll
}
function showGuide() {
  $('modalTitle').textContent = t('guide')
  const body = $('modalBody')
  body.replaceChildren(tag('p','',t('guide3')),tag('pre','','~/.codex/sessions/YYYY/MM/DD/\n~/.claude/projects/<project>/\n~/.gemini/tmp/<project>/chats/\n~/.copilot/session-state/<id>/events.jsonl'),tag('p','',t('loc')),
    tag('p','',t('guide1')),tag('pre','','diffcarry audit before.json after.json --strict\ndiffcarry demo --from gemini --to codex --pin 2\ndiffcarry formats\ndiffcarry list\ndiffcarry to codex\ndiffcarry to gemini --from copilot\ndiffcarry preview --file a.json --file b.txt --to cursor'),tag('p','',t('guide2')),
    tag('p','',t('guide4')),tag('pre','','diffcarry preview --html review.local.html'))
  $('modal').showModal()
}
function chooseTurns() {
  $('modalTitle').textContent = t('choose')
  const body = $('modalBody')
  body.replaceChildren()
  const choices = chosen.slice()
  session.users.forEach((value,i) => {
    const label = tag('label')
    const box = tag('input')
    box.type = 'checkbox'
    box.checked = choices[i]
    box.disabled = pins.has(i)
    box.onchange = () => { choices[i] = box.checked }
    label.append(box,tag('span','',String(i+1) + '. ' + (pins.has(i) ? '[Pinned] ' : '') + value))
    body.append(label)
  })
  const apply = tag('button','primary',t('done'))
  const warning = tag('p')
  apply.onclick = () => {
    if (!choices.some(Boolean)) { warning.textContent = t('one'); return }
    chosen = choices
    $('modal').close()
    render()
  }
  body.append(warning,apply)
  $('modal').showModal()
}
function parseInput(text, plain = false) {
  try { return parseText(text, plain ? {from:'text'} : {}) }
  catch (error) {
    const n = error.message.match(/--conversation 1…(\d+)/)?.[1]
    if (!n) throw error
    const conversation = window.prompt(t('conversation') + n, '1')
    if (!conversation) throw error
    return parseText(text, {conversation})
  }
}

function replaceSession(data, name) {
  if ((!sample || $('next').value) && !confirm(t('remove'))) return false
  load(data, name, false, null, { target:targetId })
  return true
}
function paste() {
  $('modalTitle').textContent = t('paste')
  const input = tag('textarea','inputBox')
  input.placeholder = t('chatSample')
  input.spellcheck = false
  input.setAttribute('aria-label',t('paste'))
  const label = tag('label')
  const plain = tag('input')
  plain.type = 'checkbox'
  label.append(plain,t('plain'))
  const apply = tag('button','primary',t('apply'))
  const warning = tag('p','warning')
  apply.onclick = () => {
    if (new Blob([input.value]).size > 32*1024*1024) { warning.textContent = t('bad'); return }
    try {
      if (replaceSession(parseInput(input.value,plain.checked),'-')) $('modal').close()
    } catch { warning.textContent = t('invalid') }
  }
  $('modalBody').replaceChildren(tag('p','',t('pasteHint')), input, label, warning, apply)
  $('modal').showModal()
  input.focus()
}
function sortSessions(entries) {
  $('modalTitle').textContent = t('orderTitle')
  const list = tag('div')
  function update() {
    list.replaceChildren()
    entries.forEach((entry,i) => {
      const row = tag('div','reorder')
      row.append(tag('span','', (i+1) + '. ' + entry.name + ' · ' + names[entry.data.source]))
      for (const dir of [-1,1]) {
        const move = tag('button','',dir === 1 ? '↓' : '↑')
        move.disabled = !entries[i+dir]
        move.onclick = () => {
          entries.splice(i,1)
          entries.splice(i+dir,0,entry)
          update()
        }
        row.append(move)
      }
      list.append(row)
    })
  }
  update()
  const apply = tag('button','primary',t('merge'))
  apply.onclick = () => {
    if (replaceSession(mergeSessions(entries.map(e => e.data)),'')) $('modal').close()
  }
  $('modalBody').replaceChildren(tag('p','',t('order')),list,apply)
  $('modal').showModal()
}
async function importFile(input) {
  const files = Array.from(input)
  if (!files.length || $('modal').open) return
  if (files.some(f => !/\.(json|jsonl|ndjson|txt|md)$/i.test(f.name)) ||
      files.reduce((n,f) => n+f.size,0) > 32*1024*1024) return toast(t('bad'))
  try {
    const entries = []
    for (const file of files) {
      const text = await file.text()
      const plain = /\.(txt|md)$/i.test(file.name) && !isTranscript(text.trim()) && !text.trim().startsWith(MARK + '\n') &&
        !/^[{\[]/.test(text.trim()) && confirm(file.name + '\n\n' + t('plain'))
      entries.push({ name:file.name, data:parseInput(text,plain) })
    }
    if (entries.length > 1) sortSessions(entries)
    else replaceSession(entries[0].data, entries[0].name)
  } catch { toast(t('invalid')) }
}
async function copy(value, demoLink = false) {
  try { await navigator.clipboard.writeText(value) }
  catch {
    const temp = tag('textarea')
    temp.value = value
    document.body.append(temp)
    temp.select()
    let ok = false
    try { ok = document.execCommand('copy') } finally { temp.remove() }
    if (!ok && demoLink) return window.prompt(t('share'), value)
    if (!ok) { if (mode === 'rich') $('raw').click(); return toast(t('failed')) }
  }
  toast(demoLink ? t('shared') : mode === 'json' ? 'JSON copied' : t('copied'))
}
function download() {
  const link = tag('a')
  link.href = URL.createObjectURL(new Blob([promptText], { type:mode === 'json' ? 'application/json' : 'text/markdown;charset=utf-8' }))
  link.download = 'handoff-to-' + targetId + (mode === 'json' ? '.json' : '.md')
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
document.querySelectorAll('[data-icon]').forEach(i => i.replaceWith(icon(i.dataset.icon)))
$('guide').onclick = $('locate').onclick = showGuide
$('close').onclick = () => $('modal').close()
$('modal').onclose = () => $('modalBody').replaceChildren()
$('edit').onclick = chooseTurns
$('theme').onclick = () => {
  const dark = document.documentElement.classList.toggle('dark-ui')
  $('theme').replaceChildren(icon(dark ? 'sun' : 'moon'))
}
$('baseline').onchange = async e => {
  const file = e.target.files[0]
  e.target.value = ''
  if (!file) return
  if (file.size > 32*1024*1024) return toast(t('bad'))
  try {
    baseline = parseInput(await file.text())
    render()
  } catch { toast(t('invalid')) }
}
$('reverse').onclick = () => {
  if ($('next').value && !confirm(t('remove'))) return
  example(targetId,session.source)
}
$('example').onclick = () => {
  if ((!sample || $('next').value) && !confirm(t('remove'))) return
  example(sample ? sources[(sources.indexOf(session.source)+1)%sources.length] : 'claude')
}
$('paste').onclick = paste
$('open').onclick = () => $('file').click()
$('file').onchange = e => { importFile(e.target.files); e.target.value = '' }
$('download').onclick = download
$('copy').onclick = () => copy(promptText)
$('share').onclick = () => {
  if (!sample) return
  // The share URL never contains user data, local paths or arbitrary query parameters.
  const link = new URL('https://xyirabbitcc.github.io/ai-agent-handoff/')
  link.searchParams.set('from', session.source)
  link.searchParams.set('to', targetId)
  if (sampleLoss && mode === 'audit') link.searchParams.set('demo','audit')
  copy(link.href, true)
}
for (const id of ['rich','raw','json','audit']) $(id).onclick = () => {
  mode = id
  render()
  $('paper').scrollTop = 0
}
for (const id of ['budget','next','notes','files','checks']) $(id).oninput = render
window.addEventListener('dragover', e => {
  e.preventDefault()
  if (e.dataTransfer.types.includes('Files')) $('dropzone').hidden = false
})
window.addEventListener('dragleave', e => { if (!e.relatedTarget) $('dropzone').hidden = true })
window.addEventListener('drop', e => { e.preventDefault(); $('dropzone').hidden = true; importFile(e.dataTransfer.files) })
if (localReport) load(localReport.session, '', false, localReport.git, localReport.options)
else {
  const from = sources.includes(params.get('from')) ? params.get('from') : 'gemini'
  example(from, params.get('to') || (from === 'gemini' ? 'codex' : other(from)))
  if (params.get('demo') === 'audit' && session.users.length > 1) {
    chosen[1] = false
    sampleLoss = true
    mode = 'audit'
    render()
  }
}
