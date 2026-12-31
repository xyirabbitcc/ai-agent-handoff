// Bundled with the shared parser and formatter by scripts/build.mjs.
const localReport = null
const $ = id => document.getElementById(id)
const words = {
  en: {
    star:'Star on GitHub',share:'Copy demo link',shared:'Demo link copied. Only the built-in example is shared.',
    private:'Local only', guide:'CLI guide',product:'AI Task Handoff',title:'Switch agents. Keep the task.',subtitle:'Merge chats, keep corrections and pick up where you left off. Try a route below or drop your files here.',
    paste:'Paste text',open:'Open files',route:'From → To',include:'Include in prompt',
    requests:'User requests',files:'Files & Git state',checks:'Recorded checks',notes:'Assistant notes',
    budget:'Character limit',next:'Next step',optional:'Optional',rich:'Preview',copy:'Copy prompt',
    foot:'Processed on this device. Check for sensitive details before sharing.',locate:'Where are my sessions?',
    dropzone:'Drop one or more sessions',sample:'Example',swap:'Switch example',reset:'Load example',edit:'Select',
    placeholder:'e.g. Start with the failing test. Keep the API unchanged.',download:'Download Markdown',close:'Close',
    count:'chars', masks:'masked',skipped:'invalid lines', rawTitle:'Markdown prompt', copied:'Prompt copied',failed:'Copy manually from the Markdown tab.',
    guide1:'From the cloned claude-codex-task-handoff folder, run npm link once. Then open a terminal in the project where you used the first agent.',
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
  },
  zh: {
    star:'去 GitHub 点 Star',share:'复制示例链接',shared:'链接已复制，仅含内置示例。',
    private:'仅限本地',guide:'命令行指南',product:'AI 任务交接',title:'换个助手，接着做。',subtitle:'把多段对话合成一份交接单，保留最新更正。切换下方示例，或直接拖入会话文件。',
    paste:'粘贴文本',open:'打开文件',route:'交接方向',include:'交接内容',requests:'用户要求',files:'文件与 Git 状态',checks:'检查记录',notes:'助手说明',
    budget:'字数上限',next:'下一步',optional:'选填',rich:'预览',copy:'复制提示词',foot:'会话在本机处理。分享前请检查敏感信息。',locate:'会话文件在哪里？',
    dropzone:'拖入一份或多份会话',sample:'示例',swap:'切换示例',reset:'载入示例',edit:'筛选',placeholder:'例如，先修复失败的测试，保持 API 不变。',download:'下载 Markdown',close:'关闭',
    count:'字符',masks:'处已遮盖',skipped:'行无效',rawTitle:'Markdown 提示词',copied:'已复制交接提示词',failed:'请从 Markdown 标签页手动复制。',
    guide1:'在下载的 claude-codex-task-handoff 文件夹中运行一次 npm link。然后回到之前使用编程助手的项目目录，打开终端。',
    guide2:'选择接手的助手。检查交接正文后输入 yes 启动对应命令行工具。提示词会作为进程参数传入，助手可能将它发送给服务提供商。',
    guide3:'下面是常见的会话目录和导出格式。macOS 在文件选择窗口按 ⌘⇧G 输入目录，其他系统可以用文件管理器打开对应路径。',
    guide4:'直接拖入的会话不含实时 Git 状态。命令行可生成带快照的私有报告。报告中会保留已启用类别的原始节选，包括因字数限制而未显示的内容。',
    choose:'筛选用户要求',done:'确认选择',one:'至少保留一条用户要求。',bad:'支持 JSON、JSONL、Markdown 和文本，总共不超过 32 MiB。',
    invalid:'未识别到用户要求。如果是无角色标记的任务，请粘贴文本并勾选整段作为一条要求。',short:'条有节选',synthetic:'示例数据',report:'本地报告',
    remove:'离开当前会话将清除筛选结果和下一步要求。继续吗？',load:'正在读取会话…',status:'分享前请检查正文',
    pasteHint:'粘贴带角色标记的对话或 JSON 导出。只有一段任务描述时，勾选下方选项即可。',
    plain:'将全部内容作为一条用户要求，包括其中的引用。',apply:'查看交接单',copyJSON:'复制 JSON',
    source:'示例来源',target:'交给哪位助手',fromText:'粘贴的文本',latest:'最新要求',goal:'初始目标',constraint:'可能的约束',
    recent:'近期要求',nextLabel:'下一步',record:'记录',file:'文件',packet:'下载 JSON',
    order:'请按从早到晚的顺序排列。助手说明和工具记录只取自最后一份会话。',merge:'合并会话',
    orderTitle:'确认会话顺序',merged:'份会话',overlap:'条重复已合并',conversation:'导出中有多个对话，请输入对话序号，范围为 1 到 ',
    chatSample:'用户：保持 API 不变。\n助手：已加重试。\n用户：只重试网络错误。',
    loc:'其他应用可以粘贴带有「用户：」「助手：」标记的对话，或使用 role/content 消息数组、ChatGPT 的 mapping JSON 和 OpenCode 会话导出。'
  }
}
const paths = {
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
const requestedLang = params.get('lang')
let lang = localReport?.options.lang || (['en','zh'].includes(requestedLang) ? requestedLang :
  navigator.language.startsWith('zh') ? 'zh' : 'en')

// Only built-in examples have translations. Never rewrite a user's transcript.
const zhDemo = {
  claude: {
    users: ['顾客点两次支付会被扣两次钱。请修好这个问题，保持结账 API 不变。',
      '改在服务端处理。复用现有订单 ID，不要引入新依赖。',
      '先解决并发问题，再跑一次结账测试。改动先别提交。'],
    notes: ['我可以给前端支付按钮加防抖。',
      '顺序重试时已能返回首次支付的收据。并发测试仍然失败，两个请求都在写入之前读到了旧数据。']
  },
  codex: {
    users: ['本地有两万条记录，搜索框输入要流畅。不要请求服务器。',
      '接下来处理过期响应。只有最新的查询能更新列表，请测试响应乱序的情况。'],
    notes: ['我把筛选移到了 Worker 里，保留了原有的排序规则。']
  }
}
for (const id of ['gemini','opencode','copilot','messages','chatgpt']) {
  zhDemo[id] = {
    users:['上传途中断网后要能重试。保持对外 API 不变。','只重试网络故障。主动取消和 HTTP 4xx 都不要重试。','先修复取消上传时的竞态，补一个回归测试。改动先别提交。'],
    notes:['用户在等待重试时点击取消，计时器仍会触发。取消上传的测试没有通过。']
  }
}
zhDemo.transcript = { users:[zhDemo.gemini.users[2],'也测一下离线时取消的情况。重试上限保持三次。'], notes:['现在每次重试前都会先检查取消信号。'] }
zhDemo.text = { users:['为桌面端搜索添加快捷键。\n\n按 Escape 之前焦点不能离开对话框。关闭时恢复原焦点，补一个纯键盘操作测试。'], notes:[] }
let session, git, sample, chosen, promptText, mode = 'rich', currentName, toastTimer, targetId
function routes() {
  agent($('from'), session.source)
  agent($('to'), targetId)
  const reversible = sample && sources.includes(targetId) && targets.includes(session.source)
  $('reverse').disabled = !reversible
  $('reverse').replaceChildren(icon(reversible ? 'swap' : 'arrow'))
}
const t = key => words[lang][key]
const number = value => value.toLocaleString('en-US')
function toast(s) {
  clearTimeout(toastTimer)
  $('toast').textContent = s
  $('toast').hidden = false
  toastTimer = setTimeout(() => { $('toast').hidden = true }, 3300)
}
function language() {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'
  document.title = 'DiffCarry · ' + t('product')
  document.querySelectorAll('[data-i]').forEach(node => node.textContent = t(node.dataset.i))
  $('repo').setAttribute('aria-label', t('star'))
  $('share').hidden = !sample
  $('locale').textContent = lang === 'en' ? '中文' : 'EN'
  $('next').placeholder = t('placeholder')
  $('guide').setAttribute('aria-label', t('guide'))
  $('guide').title = t('guide')
  for (const id of ['download','close','reverse']) {
    const label = id === 'reverse' ? t('swap') : t(id)
    $(id).title = label
    $(id).setAttribute('aria-label',label)
  }
  $('example').textContent = sample ? t('swap') : t('reset')
  $('demoTag').textContent = sample ? t('sample') : ''
  const n = session.stats.segments || 1
  $('name').textContent = n > 1 ? n + ' ' + t('merged') + ' · ' + session.stats.overlap + ' ' + t('overlap') :
    currentName === '-' ? t('fromText') : currentName || t('report')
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
  language()
  $('paper').scrollTop = 0
}
function example(source, target) {
  load(parseText(examples[source], {from:source}), agents[source].demo, true, demoGit(source), {target})
}
function preview(text, items) {
  const paper = $('paper')
  const scroll = paper.scrollTop
  paper.replaceChildren()
  if (mode !== 'rich') { paper.append(tag('pre','',text)); return }
  const title = tag('div','paper-title')
  title.append(names[session.source],icon('arrow',20),names[targetId])
  paper.append(title,tag('p','instructions',text.split('\n')[2]))
  const parts = text.slice(text.indexOf('\n## ')+1).split(/\n\n(?=## |Edit targets|工具曾请求)/)
  for (const part of parts) {
    const [first,...rest] = part.split('\n')
    const content = rest.join('\n')
    const kind = part.includes('<!-- requests -->') ? 'chat' : first.includes('Git') || /^(Edit targets|工具曾请求)/.test(first) ? 'branch' :
      /checks|历史检查/.test(first) ? 'test' : 'bot'
    const head = tag('h3')
    const label = first.replace(/^## /,'')
    const suffix = label.match(/(?:\s*\(|（).+$/)?.[0] || ''
    head.append(icon(kind),label.slice(0,label.length - suffix.length))
    if (suffix) head.append(tag('small','',suffix))
    paper.append(head)
    if (kind === 'chat') {
      const chunks = content.split('<!-- requests -->\n')[1].split('\n<!-- /requests -->')[0].split(/\n\n(?=Turn |要求 )/)
      for (const [index,chunk] of chunks.entries()) {
        const [id,...quoteLines] = chunk.split('\n')
        const latest = id.includes(' · ')
        const row = tag('div',latest ? 'turn latest' : 'turn')
        row.append(tag('b','',id.match(/\d+/)?.[0].padStart(2,'0')),tag('span','',quoteLines.map(l => l.replace(/^> /,'')).join('\n')))
        const item = items[index]
        const origin = item.reason === 'next' ? t('nextLabel') : names[item.source] + ' · ' +
          ((session.stats.segments || 1) > 1 ? t('file') + ' ' + item.segment + ' · ' : '') +
          t('record') + ' ' + item.record + (latest ? '' : ' · ' + t(item.reason))
        row.lastChild.append(tag('small','origin',origin))
        if (latest) row.append(tag('span','tag',id.split(' · ')[1]))
        paper.append(row)
      }
    } else if (kind === 'branch') {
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
  paper.scrollTop = scroll
}
function displaySession() {
  return sample && lang === 'zh' ? { ...session, ...zhDemo[session.source] } : session
}
function render() {
  const budget = Number($('budget').value)
  $('cap').textContent = number(budget)
  $('budget').style.setProperty('--value', (budget-1800)/222 + '%')
  const display = displaySession()
  const subset = display.users.filter((s,i) => chosen[i])
  const model = {...display, users:subset, origins:display.origins?.filter((s,i) => chosen[i])}
  const opts = { lang, budget, git, target:targetId, next:$('next').value,
    includeFiles:$('files').checked, includeNotes:$('notes').checked, includeChecks:$('checks').checked }
  const b = buildBrief(model,opts)
  promptText = mode === 'json' ? JSON.stringify(buildPacket(model,opts),null,2) : b.text
  $('edit').textContent = t('edit') + ' ' + subset.length + '/' + session.users.length
  for (const id of ['rich','raw','json']) $(id).setAttribute('aria-pressed',String(mode === id))
  $('copy').querySelector('span').textContent = t(mode === 'json' ? 'copyJSON' : 'copy')
  $('copy').setAttribute('aria-label',t(mode === 'json' ? 'copyJSON' : 'copy'))
  $('download').title = t(mode === 'json' ? 'packet' : 'download')
  $('download').setAttribute('aria-label',$('download').title)
  $('length').textContent = (mode === 'json' ? 'Markdown · ' : '') + number(b.text.length) + ' / ' + number(budget) + ' ' + t('count') +
    (b.shortened ? ' · ' + b.shortened + ' ' + t('short') : '') + (b.shown < b.total ? ' · ' + b.shown + '/' + b.total + ' ' + t('requests') : '')
  $('masks').replaceChildren(icon('shield',14),b.masks + ' ' + t('masks') + (session.stats.invalid ? ' · ' + session.stats.invalid + ' ' + t('skipped') : ''))
  preview(promptText,b.items)
}
function showGuide() {
  $('modalTitle').textContent = t('guide')
  const body = $('modalBody')
  body.replaceChildren(tag('p','',t('guide3')),tag('pre','','~/.codex/sessions/YYYY/MM/DD/\n~/.claude/projects/<project>/\n~/.gemini/tmp/<project>/chats/\n~/.copilot/session-state/<id>/events.jsonl'),tag('p','',t('loc')),
    tag('p','',t('guide1')),tag('pre','','diffcarry formats\ndiffcarry list\ndiffcarry to codex\ndiffcarry to gemini --from copilot\ndiffcarry preview --file a.json --file b.txt --to cursor'),tag('p','',t('guide2')),
    tag('p','',t('guide4')),tag('pre','','diffcarry preview --html review.local.html'))
  $('modal').showModal()
}
function chooseTurns() {
  $('modalTitle').textContent = t('choose')
  const body = $('modalBody')
  body.replaceChildren()
  const choices = chosen.slice()
  displaySession().users.forEach((value,i) => {
    const label = tag('label')
    const box = tag('input')
    box.type = 'checkbox'
    box.checked = choices[i]
    box.onchange = () => { choices[i] = box.checked }
    label.append(box,tag('span','',String(i+1) + '. ' + value))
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
  toast(demoLink ? t('shared') : mode === 'json' ? (lang === 'zh' ? '已复制 JSON' : 'JSON copied') : t('copied'))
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
$('locale').onclick = () => { lang = lang === 'en' ? 'zh' : 'en'; language() }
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
  const link = new URL('https://xyirabbitcc.github.io/claude-codex-task-handoff/')
  link.searchParams.set('from', session.source)
  link.searchParams.set('to', targetId)
  link.searchParams.set('lang', lang === 'zh' ? 'zh' : 'en')
  copy(link.href, true)
}
for (const id of ['rich','raw','json']) $(id).onclick = () => {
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
else example(sources.includes(params.get('from')) ? params.get('from') : 'claude', params.get('to'))
