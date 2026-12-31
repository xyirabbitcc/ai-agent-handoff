#!/usr/bin/env node
import { readFileSync, writeFileSync, lstatSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { createInterface } from 'node:readline/promises'
import { parseArgs } from 'node:util'
import { names, other, clean, scrub, MARK } from '../src/session.mjs'
import { fileURLToPath } from 'node:url'
import { agents, sources, targets, launchCommand } from '../src/agents.mjs'
import { auditHandoff, printAudit } from '../src/audit.mjs'
import { mergeSessions } from '../src/relay.mjs'
import { buildBrief, buildPacket } from '../src/brief.mjs'
import { belongsHere, discover, readSession, select } from '../src/discover.mjs'
import { snapshot, compare } from '../src/worktree.mjs'
import { demoGit } from '../src/demo.mjs'

const usage = `DiffCarry  ·  AI Agent Handoff

  diffcarry formats                            List inputs and launch or paste targets
  diffcarry demo --from gemini --to cursor          Try a synthetic session
  diffcarry audit before.json after.json       Compare user requests across handoffs
  diffcarry list                               Sessions in this project
  diffcarry preview [--file a --file b]       Print the handoff, no launch
  diffcarry to opencode --from copilot         Review Copilot CLI → OpenCode
  diffcarry to claude                          Review Codex → Claude Code
  diffcarry to codex                           Review Claude Code → Codex
  diffcarry save task.carry.json               Save a private Git checkpoint
  diffcarry check task.carry.json              Compare HEAD, index and worktree
  diffcarry resume task.carry.json             Review and launch if still current

Use --session <id prefix> or --latest for discovery in this project.
Repeat --file in chronological order to merge. Use --file - for stdin.

  --from <format>    Restrict detection. Use --from text for a plain task
  --to <target>      Destination for demo, preview and save
  --attach-here      Attach this Git worktree to unbound imports explicitly
  --conversation N   Pick one ChatGPT conversation, numbered from 1
  --json             Output a portable handoff with selected turns, no launch
  --explain          Show source positions and selection reasons on stderr

  --next "..."       Add a final user request
  --pin N            Keep turn N in full or fail. Repeat for more turns
  --strict           Exit 3 if audit finds loss, moves, excerpts or invalid records
  --budget 6000      Character cap, 1800–24000
  --no-notes         Exclude assistant messages
  --no-checks        Exclude check names and statuses
  --no-git           Exclude Git state and edit paths, allow foreign imports
  --copy             Copy the preview instead of starting a CLI
  --print            Print only, including with "to" and "resume"
  --html file.html   Write an offline review page instead of starting a CLI

Launch requires an interactive "yes". Your chosen CLI receives the prompt as
a process argument and may send it to its provider. Review for sensitive text. `

const cwd = process.cwd()
const config = {}
for (const k of ['from','to','session','budget','next','lang','html','conversation']) config[k] = { type: 'string' }
for (const k of ['help','latest','json','explain','attach-here','no-notes','no-checks','no-git','copy','print','version']) config[k] = { type: 'boolean' }
config.pin = { type:'string', multiple:true }
config.strict = { type:'boolean' }
config.file = { type:'string', multiple:true }
config.help.short = 'h'
const info = value => console.error(clean(value))

function table(rows) {
  return rows.map(s => [
    new Date(s.modified).toISOString().slice(0,16).replace('T',' ') + 'Z',
    s.source.padEnd(7), s.id, Math.ceil(s.bytes / 1024) + ' KiB'
  ].join('  ')).join('\n')
}

async function ask(question) {
  const rl = createInterface({ input: process.stdin, output: process.stderr })
  try { return (await rl.question(question)).trim() } finally { rl.close() }
}

async function sourceFile(flags, from, tty, target) {
  if (from && !agents[from].discover) throw new Error('This format needs --file <path> or --file - for stdin.')
  const matches = discover(cwd, from).filter(m => m.source !== target)
  if (matches.length > 1 && !flags.session && !flags.latest) {
    if (!tty) {
      info(table(matches.slice(0,10)))
      throw new Error('Several sessions found. Pass --session <id prefix> or --latest.')
    }
    info(table(matches.slice(0,12)).split('\n').map((line,i) => '  ' + (i+1) + '  ' + line).join('\n'))
    const pick = await ask('Session number (or press Enter to cancel): ')
    if (!/^\d+$/.test(pick) || Number(pick) > Math.min(12,matches.length) || !Number(pick)) throw new Error('Selection cancelled.')
    return matches[Number(pick)-1].file
  }
  return select(matches, flags.session, flags.latest).file
}

function createPrivate(path, contents) {
  writeFileSync(path, contents, { mode: 0o600, flag: 'wx' })
  info('Saved ' + path + ' · contains private context. Keep outside version control.')
}

function saveReview(path, session, git, options) {
  if (!path.endsWith('.html')) throw new Error('--html expects a new .html file.')
  const html = readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8')
  // Never embed the source JSONL, absolute session metadata or Git digests.
  const model = { ...session, id: '', cwd: '', projectHash: undefined, files: options.includeFiles ? session.files : [],
    notes: options.includeNotes ? session.notes : [], checks: options.includeChecks ? session.checks : [] }
  const data = { session: model, git: git && { branch: git.branch, head: git.head, hidden: git.hidden,
    files: git.files.map(({path,status,delta}) => ({path,status,delta})) },
    options: { ...options, next: scrub(options.next), git: undefined } }
  if (!html.includes('const localReport = null')) throw new Error('Viewer missing. Run node scripts/build.mjs.')
  createPrivate(path, html.replace('const localReport = null', () => 'const localReport = ' +
    JSON.stringify(data).replaceAll('<','\\u003c').replaceAll('>','\\u003e')))
}

function loadPack(path) {
  const stat = lstatSync(path)
  if (!stat.isFile() || stat.size > 3_000_000) throw new Error('Invalid checkpoint file.')
  const p = JSON.parse(readFileSync(path, 'utf8'))
  if (p?.format !== 'diffcarry/1' || !targets.includes(p.target) ||
      typeof p.text !== 'string' || !p.text.startsWith(MARK + '\n') || p.text.length > 24000 ||
      p.text !== clean(p.text) || !Array.isArray(p.git?.files)) throw new Error('Invalid handoff checkpoint.')
  return p
}

function verify(saved) {
  const changes = compare(saved, snapshot(cwd))
  if (!changes.length) return true
  info('Stale checkpoint · launch blocked\n' + changes.slice(0,16).map(c => '  ' + c).join('\n'))
  info('Create a new handoff from the latest worktree.')
  process.exitCode = 2
  return false
}

function clipboard(text) {
  const commands = process.platform === 'darwin' ? [['pbcopy']] : process.platform === 'win32' ?
    [['clip.exe']] : [['wl-copy'],['xclip','-selection','clipboard'],['xsel','--clipboard','--input']]
  for (const [cmd,...args] of commands) {
    const child = spawnSync(cmd, args, { input: text, stdio: ['pipe','ignore','ignore'], timeout: 4000 })
    if (child.status === 0) { info('Copied. Check the text before pasting.'); return }
  }
  throw new Error('Clipboard unavailable. Use --print instead.')
}

async function main() {
  const { values: f, positionals } = parseArgs({ options: config, allowPositionals: true, strict: true })
  const [command, param] = positionals
  if (f.version) return console.log('0.3.0')
  if (f.help || !command || command === 'help') return console.log(usage)
  if (command === 'audit') {
    if (positionals.length !== 3 || Object.keys(f).some(k => !['strict','json'].includes(k)) ||
        param === '-' && positionals[2] === '-') {
      throw new Error('Use diffcarry audit <before> <after> [--strict] [--json].')
    }
    const before = await readSession(param)
    const after = await readSession(positionals[2])
    const report = auditHandoff(before,after)
    console.log(f.json ? JSON.stringify(report,null,2) : printAudit(report))
    if (f.strict && !report.clean) process.exitCode = 3
    return
  }
  if (f.strict) throw new Error('Use --strict with audit.')
  if (f.pin?.some(n => !/^[1-9]\d*$/.test(n))) throw new Error('Use --pin followed by a positive user turn number.')
  if (command === 'formats') {
    console.log('Inputs (* project discovery)')
    for (const id of sources) console.log('  ' + id.padEnd(12) + agents[id].input + (agents[id].discover ? ' *' : ''))
    console.log('Destinations')
    for (const id of targets) console.log('  ' + id.padEnd(12) + names[id] + (agents[id].cli ? ' · launch or copy' : ' · paste'))
    return
  }
  if (!['demo','list','preview','to','save','check','resume'].includes(command)) throw new Error('Unknown command. See diffcarry --help.')
  const expected = ['to','save','resume','check'].includes(command) ? 2 : 1
  if (positionals.length !== expected) throw new Error('Wrong arguments. See diffcarry --help.')
  const target = command === 'to' ? param : f.to
  if (command === 'to' && f.to) throw new Error('Specify the destination only once.')
  if (f.from !== undefined && !sources.includes(f.from)) throw new Error('Unknown input. Try diffcarry formats.')
  if (target !== undefined && !targets.includes(target)) throw new Error('Unknown destination. Try diffcarry formats.')
  if (target && target === f.from) throw new Error('Source and target must differ.')
  if (f['no-git'] && f['attach-here']) throw new Error('Choose either --no-git or --attach-here.')
  if (f.conversation !== undefined && !/^[1-9]\d*$/.test(f.conversation)) throw new Error('Choose a positive conversation number.')
  if (f.file?.filter(p => p === '-').length > 1) throw new Error('Read stdin only once.')
  if (command === 'demo' && (f.file || f.session || f.latest)) throw new Error('Use preview to read your own session.')
  if (f.lang !== undefined && !['en','zh'].includes(f.lang)) throw new Error('Only English output is available.')
  if ([f.file,f.session,f.latest].filter(Boolean).length > 1) throw new Error('Use only one of --file, --session and --latest.')
  if ([f.copy,f.print,f.html,f.json].filter(Boolean).length > 1) throw new Error('Choose one output mode.')
  if (command === 'save' && (f['no-git'] || f.copy || f.html || f.print || f.json || !param.endsWith('.carry.json'))) {
    throw new Error('Use diffcarry save <name>.carry.json with Git enabled and no output flags.')
  }
  const tty = Boolean(process.stdin.isTTY && process.stderr.isTTY && process.stdout.isTTY)
  if (command === 'list') {
    const rows = discover(cwd, f.from)
    return console.log(rows.length ? table(rows) : 'No sessions in this project. Try diffcarry demo or --file <path>.')
  }
  let pack
  if (command === 'resume' || command === 'check') {
    if (Object.keys(f).some(k => !['copy','print'].includes(k))) throw new Error('Saved checkpoints only support --copy or --print.')
    pack = loadPack(param)
    if (!verify(pack.git)) return
    if (command === 'check') return console.log('OK · No changes detected in covered Git state.')
  } else {
    const demo = command === 'demo'
    // Preserve the original two defaults. An explicit file or session is
    // always detected on its own merits, regardless of the destination.
    const legacy = command === 'to' && !f.file && !f.session && ['claude','codex'].includes(target)
    const from = f.from || (demo ? (target === 'claude' ? 'codex' : 'claude') : legacy ? other(target) : undefined)
    const files = demo ? [fileURLToPath(new URL('../examples/' + agents[from].demo, import.meta.url))] :
      f.file || [await sourceFile(f, from, tty, target)]
    const parsed = []
    let unbound = false
    for (const file of files) {
      const session = await readSession(file, { from, conversation: f.conversation })
      if (!demo && !f['no-git']) {
        if (!session.cwd && !session.projectHash) {
          if (!f.file) throw new Error('Session no longer matches the project. Run list again.')
          unbound = true
        } else if (!belongsHere(cwd,session)) {
          throw new Error('Session and current project differ. Run in its original project or use --no-git for a text-only import.')
        }
      }
      parsed.push(session)
    }
    const source = mergeSessions(parsed)
    const attach = !f['no-git'] && (!unbound || f['attach-here'])
    if (unbound && !attach) info('No project in import. Git excluded. Use --attach-here to bind this worktree.')
    const git = !attach ? null : demo ? demoGit(source.source) : snapshot(cwd)
    const options = { target, pins: (f.pin || []).map(Number), next: f.next ?? '', budget: Number(f.budget ?? 6000), git,
      includeNotes: !f['no-notes'], includeFiles: !!attach, includeChecks: !f['no-checks'] }
    const b = buildBrief(source, options)
    info((demo ? 'Synthetic demo · ' : '') + names[source.source] + ' → ' + names[b.target] +
      ' · ' + b.shown + '/' + b.total + ' user turns · ' + b.text.length + ' chars · ' + b.masks + ' masks')
    if (b.shortened) info(b.shortened + ' excerpt(s) shortened. Increase --budget to include more.')
    if (source.stats.invalid) info(source.stats.invalid + ' unreadable JSONL line(s) skipped.')
    if (git?.hidden || git?.sampled) info('Git coverage: ' + git.hidden + ' hidden paths, ' + git.sampled + ' metadata-only.')
    if (parsed.length > 1) info(parsed.length + ' sessions · ' + source.stats.overlap + ' overlapping turns removed')
    if (f.explain) for (const item of b.items) {
      info('#' + (item.i + 1) + '  ' + item.source + ' ' + item.segment + '/' + item.record + '  ' + item.reason +
        (item.pinned ? ' · pinned' : '') + (item.inherited ? ' · carried' : '') + (item.shortened ? ' · excerpt' : ''))
    }
    if (f.json) return console.log(JSON.stringify(buildPacket(source, options), null, 2))
    if (f.html) return saveReview(f.html, source, git, options)
    pack = { format: 'diffcarry/1', target: b.target, text: b.text, git }
    if (command === 'save') {
      if (!git) throw new Error('Checkpoints require Git. Use preview for a text-only handoff.')
      return createPrivate(param, JSON.stringify(pack, null, 2) + '\n')
    }
  }
  if (f.copy) return clipboard(pack.text)
  process.stdout.write(pack.text)
  if (!['to','resume'].includes(command) || f.print) return
  const launch = launchCommand(pack.target, pack.text)
  if (!launch) return info('Paste this handoff in ' + names[pack.target] + ' or use --copy.')
  if (f.file?.includes('-') || !tty) return info('Preview only · launch requires an interactive terminal.')
  info('Review for sensitive text. The prompt is visible in process arguments and may go to the CLI provider.')
  const confirmation = await ask('Start ' + names[pack.target] + ' in this directory? Type yes to continue: ')
  if (confirmation !== 'yes') return info('Cancelled. No CLI started.')
  if (pack.git && !verify(pack.git)) return
  const result = spawnSync(launch.command, launch.args, { stdio: 'inherit', shell: false })
  if (result.error) throw new Error('Could not start ' + pack.target + '. Install its CLI on PATH or use --copy.')
  process.exitCode = result.status ?? 1
}

main().catch(e => {
  // Never echo an entire malformed transcript or spawn arguments in an error.
  const msg = e instanceof SyntaxError ? 'Invalid JSON.' : e.message
  info('diffcarry: ' + scrub(msg).split('\n')[0].slice(0,260))
  process.exitCode = 1
})
