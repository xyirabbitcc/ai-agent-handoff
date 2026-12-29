import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, realpathSync, readlinkSync } from 'node:fs'
import { resolve, relative, isAbsolute, sep } from 'node:path'
import { scrub, sensitive } from './session.mjs'

const digest = value => createHash('sha256').update(value).digest('hex')
export function canonical(path) {
  try { return realpathSync(path) } catch { return resolve(path) }
}
const inside = (parent, path) => {
  const rel = relative(parent, path)
  return rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel)
}

function git(cwd, ...args) {
  return execFileSync('git', ['--no-optional-locks', '-c', 'core.fsmonitor=false', ...args], {
    cwd, encoding: 'utf8', timeout: 12000, maxBuffer: 16 * 1024 * 1024, stdio: ['ignore','pipe','pipe']
  })
}

export function gitRoot(cwd) {
  try { return canonical(git(cwd, 'rev-parse', '--show-toplevel').trimEnd()) } catch { return null }
}
export function sameProject(cwd, origin, root = gitRoot(cwd)) {
  if (!origin || !isAbsolute(origin)) return false
  const path = canonical(origin)
  return canonical(cwd) === path || !!root && inside(root, path) && gitRoot(path) === root
}

function deltas(root, head) {
  if (!head) return new Map()
  const changes = git(root, 'diff', '--no-ext-diff', '--no-textconv', '--no-renames', '--numstat', '-z', 'HEAD', '--')
  const result = new Map()
  for (const entry of changes.split('\0')) {
    const parsed = entry.match(/^(\d+|-)\t(\d+|-)\t([\s\S]+)$/)
    if (parsed) result.set(parsed[3], parsed[1] === '-' ? 'binary' : '+' + parsed[1] + ' -' + parsed[2])
  }
  return result
}

export function snapshot(cwd) {
  const root = gitRoot(cwd)
  if (!root) return null
  let head = null, branch = 'detached'
  try { head = git(root, 'rev-parse', '--verify', 'HEAD').trim() } catch { /* new repository */ }
  try { branch = git(root, 'symbolic-ref', '--short', 'HEAD').trim() } catch { /* detached */ }
  const status = git(root, 'status', '--porcelain=v1', '--no-renames', '--untracked-files=all', '-z')
  const index = git(root, 'diff', '--cached', '--no-ext-diff', '--no-textconv', '--raw', '--no-renames', '--no-abbrev', '-z', '--')
  const sizes = deltas(root, head)
  const files = []
  let hidden = 0, sampled = 0, remaining = 48 * 1024 * 1024
  for (const row of status.split('\0')) {
    if (!row) continue
    const name = row.slice(3)
    if (sensitive(name)) { hidden++; continue }
    if (files.length >= 1500) throw new Error('Over 1500 changed paths. Reduce the worktree or pass --no-git.')
    const path = resolve(root, name)
    let hash = 'deleted'
    if (!inside(root, path)) throw new Error('Git returned a path outside the worktree.')
    try {
      const stat = lstatSync(path)
      if (stat.isSymbolicLink()) hash = digest(readlinkSync(path))
      else if (stat.isFile() && stat.size <= Math.min(remaining, 8 * 1024 * 1024) && inside(root, canonical(path))) {
        hash = digest(readFileSync(path))
        remaining -= stat.size
      } else {
        sampled++
        hash = digest([stat.size,stat.mtimeMs,stat.mode].join('/'))
      }
    } catch (e) {
      if (e.code !== 'ENOENT') throw new Error('Cannot fingerprint a changed path. Retry or pass --no-git.')
    }
    files.push({ path: scrub(name).replace(/\s/g,' '), status: row.slice(0,2).replaceAll(' ','.'),
      delta: sizes.get(name) || '', hash: digest(name + '\0' + hash) })
  }
  return { root: digest(root), head, branch: scrub(branch), index: digest(index), files, hidden, sampled }
}

// Comparing only filenames or git status would miss edits to already dirty files.
export function compare(saved, now) {
  if (!saved || !now) return ['No comparable Git snapshot.']
  if (saved.root !== now.root) return ['Different Git worktree.']
  const changes = []
  if (saved.head !== now.head) changes.push('HEAD moved')
  if (saved.branch !== now.branch) changes.push('Branch changed')
  if (saved.index !== now.index) changes.push('Staged changes differ')
  const old = new Map(saved.files.map(f => [f.path, f]))
  for (const file of now.files) {
    const previous = old.get(file.path)
    if (!previous) changes.push('New change: ' + file.path)
    else if (previous.status !== file.status || file.hash !== previous.hash) changes.push('Changed again: ' + file.path)
    old.delete(file.path)
  }
  for (const name of old.keys()) changes.push('No longer dirty: ' + name)
  return changes
}
