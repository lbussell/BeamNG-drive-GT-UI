import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import semver from 'semver'

const initial = '0.0.0-alpha.0'

export function parseTag(tag) {
  // Keep the original build metadata, but strip a single optional prefix.
  if (!/^[vV]?\d/.test(tag) || tag !== tag.trim()) return null
  return semver.parse(tag.replace(/^[vV]/, ''))
}

export function gitVersion(root) {
  if (!existsSync(join(root, '.git'))) return { version: initial }
  const git = (...args) => execFileSync('git', args, {
    cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
  }).trimEnd()
  const head = git('rev-parse', '--revs-only', 'HEAD')
  if (!head) return { version: initial }

  // Use the commit ID for both lightweight and annotated tags.
  const tags = new Map()
  const refs = git('for-each-ref', '--format=%(refname:strip=2) %(objectname) %(*objectname)', 'refs/tags')
  for (const line of refs.split('\n')) {
    const [tag, object, target] = line.split(' ')
    const commit = target || object
    const value = parseTag(tag)
    if (value && (!tags.has(commit) || value.compare(tags.get(commit).value) > 0)) {
      tags.set(commit, { tag, value })
    }
  }
  const exact = tags.get(head)
  if (exact) return { version: exact.value.raw, tag: exact.tag }

  // MinVer follows parents in Git order, stopping at the first tag on each
  // path. A merged branch can win by version, but never adds to another
  // path's height. A shared ancestor keeps the first path's height.
  const parents = new Map()
  for (const line of git('rev-list', '--parents', head).split('\n')) {
    const [id, ...ids] = line.split(' ')
    parents.set(id, ids)
  }
  const stack = [[head, 0]]
  const seen = new Set()
  let best, rootHeight
  while (stack.length) {
    const [id, height] = stack.pop()
    if (seen.has(id)) continue
    seen.add(id)
    const tag = tags.get(id)
    if (tag) {
      if (!best || tag.value.compare(best.value) > 0) best = { value: tag.value, height }
      continue
    }
    const ids = parents.get(id)
    if (!ids.length) rootHeight ??= height
    for (let i = ids.length - 1; i >= 0; i--) stack.push([ids[i], height + 1])
  }

  const { value, height } = best ?? { value: semver.parse(initial), height: rootHeight }
  const base = value.prerelease.length ? value.version : semver.inc(value, 'patch') + '-alpha.0'
  return { version: height ? base + '.' + height : base }
}
