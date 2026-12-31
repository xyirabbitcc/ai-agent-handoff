import { sources } from './agents.mjs'

// Readers emit only role text, narrow tool fields and source positions. No raw
// tool bodies, attachments, event IDs or provider configs belong in the brief.
export const PACKET = 'diffcarry/handoff/1'
const listOf = value => Array.isArray(value) ? value : []
const publicRole = r => r === 'user' || r === 'assistant'
const hiddenMessage = r => !r || r.synthetic || r.isSynthetic || r.isSidechain || r.isMeta || r.ignored || r.hidden || r.thought ||
  ['analysis','reasoning','commentary_private'].includes(r.phase) || ['analysis','reasoning'].includes(r.channel)
const toolStatus = ok => ok === true ? 'tool OK' : ok === false ? 'tool error' : 'unknown'
function editOrCheck(sink, tool, args, status) {
  const key = Symbol()
  sink.tool(key, tool, args)
  sink.result(key, status)
}

function genericMessage(r, sink) {
  if (publicRole(r?.role) && !hiddenMessage(r) && (!r.recipient || r.recipient === 'all')) sink.speak(r.role, r.content)
}
function geminiText(value) {
  if (typeof value === 'string') return value
  return (Array.isArray(value) ? value : [value]).map(p =>
    typeof p === 'string' ? p : p && !p.thought && !p.functionResponse && !p.functionCall &&
      !p.inlineData && !p.fileData && !p.thoughtSignature && typeof p.text === 'string' ? p.text : ''
  ).filter(Boolean).join('\n')
}
function geminiMessage(r, sink) {
  if (hiddenMessage(r)) return
  if (r.type === 'user') sink.speak('user', geminiText(r.displayContent ?? r.content))
  if (r.type !== 'gemini') return
  sink.speak('assistant', geminiText(r.content))
  for (const t of listOf(r.toolCalls)) {
    if (t && !t.agentId) editOrCheck(sink, t.name, t.args, toolStatus(
      t.status === 'success' ? true : t.status === 'error' ? false : undefined))
  }
}

function copilotEvent(r, sink) {
  const d = r.data
  if (!d || r.agentId || r.ephemeral || d.parentAgentTaskId || hiddenMessage(d)) return
  switch (r.type) {
    case 'user.message':
      if (!d.agentAuthored && !d.isAutopilotContinuation) sink.speak('user', d.content)
      break
    case 'assistant.message': sink.speak('assistant', d.content); break
    case 'tool.execution_start':
      if (!d.mcpServerName) sink.tool(d.toolCallId, d.toolName, d.arguments)
      break
    case 'tool.execution_complete': {
      const code = d.shellExecution?.exitCode
      sink.result(d.toolCallId, Number.isSafeInteger(code) ? 'exit ' + code : toolStatus(d.success))
      break
    }
  }
}

function openCodeMessage(r, sink) {
  // V1 uses info/parts. The session transfer format uses type/text/content.
  const info = r?.info || r
  if (hiddenMessage(info)) return
  const role = info.role || info.type
  if (info.sessionID && sink.meta.id && info.sessionID !== sink.meta.id) throw new Error('Mixed sessions in OpenCode export.')
  if (!publicRole(role)) return
  if (role === 'user' && typeof r.text === 'string') {
    if (!/^\[redacted:text:/.test(r.text)) sink.speak(role, r.text)
    return
  }
  const parts = listOf(r.parts ?? r.content).filter(p => !hiddenMessage(p) && !p?.thought)
  sink.speak(role, parts.filter(p => p.type === 'text' && !/^\[redacted:text:/.test(p.text)))
  if (role !== 'assistant') return
  for (const p of parts) {
    if (p.type !== 'tool' || !p.state || p.executed === false) continue
    const code = p.state.metadata?.exit
    const status = p.state.status
    editOrCheck(sink, p.tool || p.name, p.state.input, Number.isSafeInteger(code) ? 'exit ' + code :
      toolStatus(status === 'error' ? false : status === 'completed' ? true : undefined))
  }
}

function readChatGPT(chat, sink) {
  const path = [], seen = new Set()
  let cursor = chat.current_node
  while (cursor != null) {
    if (typeof cursor !== 'string' || seen.has(cursor) || !Object.hasOwn(chat.mapping, cursor)) {
      throw new Error('Broken or cyclic ChatGPT conversation branch.')
    }
    seen.add(cursor)
    const node = chat.mapping[cursor]
    if (!node) throw new Error('Missing ChatGPT conversation node.')
    path.push(node.message)
    cursor = node.parent
  }
  sink.identify('chatgpt')
  for (const m of path.reverse()) {
    sink.stats.lines++
    const role = m?.author?.role
    if (!publicRole(role) || hiddenMessage(m) || m.metadata?.is_visually_hidden_from_conversation ||
        m.metadata?.is_user_system_message || (m.recipient && m.recipient !== 'all') ||
        !['text','multimodal_text'].includes(m.content?.content_type)) continue
    sink.speak(role, listOf(m.content.parts).filter(p => typeof p === 'string').join('\n'))
  }
}

// Gemini and Copilot can revise past events. Apply edits before extracting
// requests or check statuses, so a withdrawn turn cannot leave stale evidence.
function revise(records, r) {
  const copilot = r.type === 'session.snapshot_rewind'
  if (copilot && Array.isArray(r.data?.eventIds)) {
    for (const id of r.data.eventIds) records.delete(id)
    return
  }
  if (copilot || '$rewindTo' in r) {
    const first = copilot ? r.data?.upToEventId : r.$rewindTo
    if (!records.has(first)) throw new Error('Incomplete rewind history. Export a complete session.')
    let remove = false
    for (const id of records.keys()) {
      if (id === first) remove = true
      if (remove) records.delete(id)
    }
    return
  }
  const patch = r.$patch
  if (!patch || typeof patch !== 'object') throw new Error('Invalid message patch.')
  for (const change of [patch, ...listOf(patch.updates)]) {
    const item = records.get(change?.id)
    if (item && change && Object.hasOwn(change, 'content')) {
      item.row.content = change.content
      delete item.row.displayContent
    }
  }
  for (const id of listOf(patch.removeIds)) records.delete(id)
  if (Array.isArray(patch.orderIds)) {
    const ordered = new Map()
    // Gemini lists only the suffix being reordered. Unlisted turns stay first.
    const tail = new Set(patch.orderIds)
    for (const [id, entry] of records) if (!tail.has(id)) ordered.set(id, entry)
    for (const id of tail) if (records.has(id)) ordered.set(id, records.get(id))
    records.clear()
    for (const [id, entry] of ordered) records.set(id, entry)
  }
}

export function createAdapter(sink) {
  const { meta, stats, identify } = sink
  const records = new Map()
  function push(r, m) {
    if (!r || typeof r !== 'object') { stats.invalid++; return true }
    if (m?.source === 'gemini' || m?.source === 'copilot') {
      identify(m.source, m.id, m.cwd, m.projectHash)
      if (m.source === 'gemini') {
        for (const row of listOf(r.messages)) { stats.lines++; push(row) }
        return true
      }
    }
    if (typeof r.role === 'string' && ('content' in r) && !r.message && !r.payload) {
      identify('messages', r.sessionId || r.session_id)
      genericMessage(r, sink)
      return true
    }
    if (r.type === 'response_item' || r.type === 'event_msg' || m?.source === 'codex' ||
        (m?.source === 'claude' && r.message)) return false
    if (['user.message','assistant.message','tool.execution_start','tool.execution_complete','session.snapshot_rewind'].includes(r.type)) {
      identify('copilot')
    }
    if (meta.source !== 'gemini' && meta.source !== 'copilot') return false
    if ((meta.source === 'gemini' && ('$rewindTo' in r || '$patch' in r)) ||
        (meta.source === 'copilot' && r.type === 'session.snapshot_rewind')) {
      revise(records, r)
    } else if (meta.source === 'copilot' && r.type === 'session.context_changed' &&
               (r.data?.cwd || r.data?.context?.cwd)) {
      const cwd = r.data.cwd || r.data.context.cwd
      if (typeof cwd === 'string') meta.cwd = cwd
    } else if (typeof r.type === 'string') {
      // Keep only the fields needed for replay. Large tool results can be dropped immediately.
      const row = meta.source === 'gemini' ?
        { type: r.type, content: r.content, displayContent: r.displayContent,
          toolCalls: listOf(r.toolCalls).map(t => t && ({ name:t.name, args:t.args, status:t.status, agentId:t.agentId })) } :
        { type:r.type, agentId:r.agentId, ephemeral:r.ephemeral,
          data: r.data && { content:r.data.content, phase:r.data.phase, channel:r.data.channel,
            parentAgentTaskId:r.data.parentAgentTaskId, agentAuthored:r.data.agentAuthored,
            isAutopilotContinuation:r.data.isAutopilotContinuation, toolCallId:r.data.toolCallId,
            toolName:r.data.toolName, arguments:r.data.arguments, mcpServerName:r.data.mcpServerName,
            success:r.data.success, shellExecution:r.data.shellExecution } }
      if (!hiddenMessage(r) && !hiddenMessage(r.data || r)) {
        records.set(typeof r.id === 'string' ? r.id : Symbol(), { row, record:stats.lines })
      }
    }
    return true
  }
  function finish() {
    if (!records.size) return
    const n = stats.lines
    for (const { row, record } of records.values()) {
      stats.lines = record
      if (meta.source === 'gemini') geminiMessage(row, sink)
      else copilotEvent(row, sink)
    }
    stats.lines = n
    records.clear()
  }
  return { push, finish }
}

const isChat = x => x && x.mapping && typeof x.current_node === 'string'
export function readDocument(doc, sink, adapter, options) {
  const { identify, stats } = sink
  if (doc.format === PACKET) {
    if (!Array.isArray(doc.requests) || !doc.requests.length || !sources.includes(doc.source)) throw new Error('Invalid handoff packet.')
    identify(doc.source)
    for (const turn of doc.requests) {
      if (!turn || typeof turn.text !== 'string' || !sources.includes(turn.source) ||
          !Number.isSafeInteger(turn.record) || turn.record < 1) throw new Error('Invalid handoff request.')
      stats.lines++
      stats.inherited++
      sink.speak('user', turn.text, false, { source:turn.source, record:turn.record, inherited:true, truncated:turn.shortened })
    }
    return true
  }
  if (doc.format && typeof doc.format === 'string' && doc.format.startsWith('diffcarry/')) {
    throw new Error('Unknown handoff format or private checkpoint. Use resume for .carry.json.')
  }
  if (isChat(doc) || Array.isArray(doc) && doc.some(isChat)) {
    const chats = Array.isArray(doc) ? doc : [doc]
    if (chats.length > 1 && !options.conversation) throw new Error('Choose one ChatGPT conversation with --conversation 1…' + chats.length + '.')
    const n = Number(options.conversation ?? 1)
    if (!Number.isInteger(n) || !isChat(chats[n-1])) throw new Error('Invalid conversation index.')
    readChatGPT(chats[n-1], sink)
    return true
  }
  if (doc.sessionId && typeof doc.projectHash === 'string') {
    if (doc.kind === 'subagent') throw new Error('Choose a main Gemini CLI session.')
    stats.lines++
    adapter.push(doc, {source:'gemini', id:doc.sessionId, projectHash:doc.projectHash})
    return true
  }
  if (doc.info?.id && Array.isArray(doc.messages) && doc.messages.some(row => row?.info?.role || row?.type === 'user')) {
    const info = doc.info
    if (info.parentID || info.parentId) throw new Error('Choose a main OpenCode session.')
    identify('opencode', info.id, info.location?.directory || info.directory)
    let reverted = info.revert?.messageID || info.revert?.messageId
    for (const r of doc.messages) {
      if (reverted && (r?.info?.id || r?.id) === reverted) { reverted = null; break }
      stats.lines++
      openCodeMessage(r, sink)
    }
    if (reverted) throw new Error('OpenCode revert point is missing.')
    return true
  }
  const rows = Array.isArray(doc) ? doc : doc.messages
  if (!Array.isArray(rows)) return false
  for (const r of rows) {
    if (!r || typeof r.role !== 'string' || !Object.hasOwn(r,'content')) throw new Error('Expected role/content messages from one conversation.')
    identify('messages', r.sessionId || r.session_id)
    stats.lines++
    genericMessage(r, sink)
  }
  return true
}

const speaker = /^(?:#{1,4}\s+)?(?:\*\*)?(user|human|assistant|ai|cursor|system|developer|tool|reasoning|analysis|\u7528\u6237|\u6211|\u52a9\u624b|\u7cfb\u7edf|\u5de5\u5177|\u5f00\u53d1\u8005|\u601d\u8003|\u63a8\u7406)(?:\*\*)?(?:\s*[:\uff1a]\s*|\s*$)(.*)$/i
export const isTranscript = input => speaker.test(input.split('\n',1)[0])
export function parseTranscript(text, sink, plain) {
  if (plain) {
    sink.identify('text')
    sink.stats.lines = 1
    sink.speak('user', text)
    return
  }
  sink.identify('transcript')
  let role, line, buffer = [], fence = ''
  function flush() {
    if (role) sink.speak(role, buffer.join('\n').trim(), false, {record:line})
    buffer = []
  }
  for (const s of text.split('\n')) {
    sink.stats.lines++
    const marker = s.match(/^\s*([~\x60]{3,})/)?.[1]
    if (marker && (!fence || marker.startsWith(fence))) fence = fence ? '' : marker
    const match = !fence && s.match(speaker)
    if (!match) { if (role) buffer.push(s); continue }
    flush()
    const who = match[1].toLowerCase()
    role = ['user','human','\u7528\u6237','\u6211'].includes(who) ? 'user' :
      ['assistant','ai','cursor','\u52a9\u624b'].includes(who) ? 'assistant' : null
    line = sink.stats.lines
    buffer.push(match[2])
  }
  flush()
}
