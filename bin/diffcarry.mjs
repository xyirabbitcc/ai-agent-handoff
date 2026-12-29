#!/usr/bin/env node
import { readFileSync, writeFileSync, lstatSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { createInterface } from 'node:readline/promises'
import { parseArgs } from 'node:util'
import { names, other, clean, scrub, MARK } from '../src/session.mjs'
import { buildBrief } from '../src/brief.mjs'
import { discover, readSession, select } from '../src/discover.mjs'
import { sameProject, snapshot, compare } from '../src/worktree.mjs'
import { demoGit } from '../src/demo.mjs'

const usage = `DiffCarry · switch between Claude Code and Codex

  diffcarry demo [--from codex|claude]          Try a synthetic session
  diffcarry list                               Sessions in this project
  diffcarry preview [--from codex|claude]       Print the handoff, no launch
  diffcarry to claude                          Review Codex → Claude Code
  diffcarry to codex                           Review Claude Code → Codex
  diffcarry save task.carry.json               Save a private Git checkpoint
  diffcarry check task.carry.json              Compare HEAD, index and worktree
  diffcarry resume task.carry.json             Review and launch if still current

Choose one source with --session <id prefix>, --latest, or --file <path.jsonl>.
A single match is selected automatically. Run from the intended project.

  --next "..."       Add a final user request
  --lang en|zh       Handoff language (default en, original quotes preserved)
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
for (const k of ['from','session','file','budget','next','lang','html']) config[k] = { type: 'string' }
for (const k of ['help','latest','no-notes','no-checks','no-git','copy','print','version']) config[k] = { type: 'boolean' }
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

async function sourceFile(flags, from, tty) {
  if (flags.file) return flags.file
  const matches = discover(cwd, from)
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
  const model = { ...session, id: '', cwd: '', files: options.includeFiles ? session.files : [],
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
  if (p?.format !== 'diffcarry/1' || !['claude','codex'].includes(p.target) ||
      typeof p.text !== 'string' || !p.text.startsWith(MARK + '\n') || p.text.length > 24000 ||
      p.text !== clean(p.text) || !Array.isArray(p.git?.files)) throw new Error('Invalid DiffCarry checkpoint.')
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
  if (f.version) return console.log('0.1.0')
  if (f.help || !command || command === 'help') return console.log(usage)
  if (!['demo','list','preview','to','save','check','resume'].includes(command)) throw new Error('Unknown command. See diffcarry --help.')
  const expected = ['to','save','resume','check'].includes(command) ? 2 : 1
  if (positionals.length !== expected) throw new Error('Wrong arguments. See diffcarry --help.')
  for (const value of [f.from, command === 'to' ? param : undefined]) {
    if (value !== undefined && !['codex','claude'].includes(value)) throw new Error('Choose codex or claude.')
  }
  if (f.lang !== undefined && !['en','zh'].includes(f.lang)) throw new Error('Choose --lang en or --lang zh.')
  if ([f.file,f.session,f.latest].filter(Boolean).length > 1) throw new Error('Use only one of --file, --session and --latest.')
  if ([f.copy,f.print,f.html].filter(Boolean).length > 1) throw new Error('Choose one output mode.')
  if (command === 'save' && (f['no-git'] || f.copy || f.html || f.print || !param.endsWith('.carry.json'))) {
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
    const from = command === 'to' ? other(param) : f.from
    if (f.from && from !== f.from) throw new Error('Source and target must differ.')
    const file = demo ? new URL('../examples/' + (from || 'claude') + '.jsonl', import.meta.url) : await sourceFile(f, from, tty)
    const source = await readSession(demo ? (await import('node:url')).fileURLToPath(file) : file)
    if (from && source.source !== from) throw new Error('The selected transcript belongs to the wrong agent.')
    if (!demo && !f['no-git'] && !sameProject(cwd,source.cwd)) {
      throw new Error('Session and current project differ. Run in its original project or use --no-git for a text-only import.')
    }
    const git = f['no-git'] ? null : demo ? demoGit(source.source) : snapshot(cwd)
    const options = { lang: f.lang ?? 'en', next: f.next ?? '', budget: Number(f.budget ?? 6000), git,
      includeNotes: !f['no-notes'], includeFiles: !f['no-git'], includeChecks: !f['no-checks'] }
    const b = buildBrief(source, options)
    info((demo ? 'Synthetic demo · ' : '') + names[source.source] + ' → ' + names[other(source.source)] +
      ' · ' + b.shown + '/' + b.total + ' user turns · ' + b.text.length + ' chars · ' + b.masks + ' masks')
    if (b.shortened) info(b.shortened + ' excerpt(s) shortened. Increase --budget to include more.')
    if (source.stats.invalid) info(source.stats.invalid + ' unreadable JSONL line(s) skipped.')
    if (git?.hidden || git?.sampled) info('Git coverage: ' + git.hidden + ' hidden paths, ' + git.sampled + ' metadata-only.')
    if (f.html) return saveReview(f.html, source, git, options)
    pack = { format: 'diffcarry/1', target: other(source.source), text: b.text, git }
    if (command === 'save') {
      if (!git) throw new Error('Checkpoints require Git. Use preview for a text-only handoff.')
      return createPrivate(param, JSON.stringify(pack, null, 2) + '\n')
    }
  }
  if (f.copy) return clipboard(pack.text)
  process.stdout.write(pack.text)
  if (!['to','resume'].includes(command) || f.print) return
  if (!tty) return info('Preview only · launch requires an interactive terminal.')
  info('Review for sensitive text. The prompt is visible in process arguments and may go to the CLI provider.')
  const confirmation = await ask('Start ' + names[pack.target] + ' in this directory? Type yes to continue: ')
  if (confirmation !== 'yes') return info('Cancelled. No CLI started.')
  if (pack.git && !verify(pack.git)) return
  const result = spawnSync(pack.target, [pack.text], { stdio: 'inherit', shell: false })
  if (result.error) throw new Error('Could not start ' + pack.target + '. Install its CLI on PATH or use --copy.')
  process.exitCode = result.status ?? 1
}

main().catch(e => {
  // Never echo an entire malformed transcript or spawn arguments in an error.
  const msg = e instanceof SyntaxError ? 'Invalid JSON.' : e.message
  info('diffcarry: ' + scrub(msg).split('\n')[0].slice(0,260))
  process.exitCode = 1
})
