import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { devNull, tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gitVersion, parseTag } from './version.mjs'

function repository(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'hud-version-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const options = {
    cwd, encoding: 'utf8', stdio: 'pipe',
    env: { ...process.env, GIT_CONFIG_GLOBAL: devNull, GIT_CONFIG_NOSYSTEM: '1' },
  }
  const git = (...args) => execFileSync('git', args, options)
  git('init', '-q', '-b', 'main')
  git('config', 'user.name', 'Version test')
  git('config', 'user.email', 'test@example.invalid')
  let sequence = 0
  const commit = () => git('commit', '--allow-empty', '-qm', 'Test ' + ++sequence)
  const read = () => gitVersion(cwd)
  const script = fileURLToPath(new URL('release.mjs', import.meta.url))
  const release = input => execFileSync(process.execPath, [script, input], options).trim()
  return { git, commit, read, release }
}

test('untagged builds count from the root and ignore unrelated or malformed tags', t => {
  const { git, commit, read } = repository(t)
  assert.equal(read().version, '0.0.0-alpha.0')
  commit()
  assert.equal(read().version, '0.0.0-alpha.0')
  git('tag', 'snapshot')
  commit()
  git('tag', 'v01.2.3')
  assert.equal(read().version, '0.0.0-alpha.0.1')
  commit()
  assert.equal(read().version, '0.0.0-alpha.0.2')
})

test('an exact release keeps metadata, then bumps the patch and adds height', t => {
  const { git, commit, read } = repository(t)
  commit()
  git('tag', '-a', 'v0.1.0+build.5', '-m', 'First release')
  assert.deepEqual(read(), { version: '0.1.0+build.5', tag: 'v0.1.0+build.5' })
  commit()
  assert.deepEqual(read(), { version: '0.1.1-alpha.0.1' })
  git('tag', 'v1.0')
  commit()
  assert.equal(read().version, '0.1.1-alpha.0.2')
})

test('the first tagged commit wins on a path, using its highest SemVer', t => {
  const { git, commit, read } = repository(t)
  commit()
  git('tag', 'v3.0.0')
  commit()
  git('tag', '2.0.0-beta.10+build.2')
  git('tag', 'v2.0.0-beta.9')
  assert.equal(read().version, '2.0.0-beta.10+build.2')
  commit()
  commit()
  assert.equal(read().version, '2.0.0-beta.10.2')
})

test('merges choose the higher branch version and count only its path', t => {
  const { git, commit, read } = repository(t)
  commit()
  git('switch', '-qc', 'feature')
  commit()
  git('tag', 'v0.2.0-rc.1')
  commit()
  git('switch', '-q', 'main')
  commit()
  git('tag', 'v0.1.0')
  assert.equal(read().version, '0.1.0')
  git('merge', '-q', '--no-edit', 'feature')
  assert.equal(read().version, '0.2.0-rc.1.2')
})

test('a shared ancestor uses the first parent path even when it is longer', t => {
  const { git, commit, read } = repository(t)
  commit()
  git('tag', 'v0.1.0')
  git('switch', '-qc', 'feature')
  commit()
  git('switch', '-q', 'main')
  commit()
  commit()
  git('merge', '-q', '--no-edit', 'feature')
  assert.equal(read().version, '0.1.1-alpha.0.3')
})

test('manual releases accept either spelling and reuse exact tags', t => {
  const { git, commit, release } = repository(t)
  commit()
  assert.equal(release(''), 'tag=v0.0.0-alpha.0\ncreate=true\nprerelease=true')
  assert.equal(release('0.1.0'), 'tag=v0.1.0\ncreate=true\nprerelease=false')
  assert.equal(release('v0.1.0'), release('0.1.0'))
  git('tag', '0.1.0-rc.1')
  assert.equal(release(''), 'tag=0.1.0-rc.1\ncreate=false\nprerelease=true')
  assert.equal(release('v0.1.0-rc.1'), release(''))
  assert.equal(release('0.1.0'), 'tag=v0.1.0\ncreate=true\nprerelease=false')
  assert.throws(() => release('0.0.9'), /already has tag/)
  assert.throws(() => release('v0.1'), /Expected a version/)
})

test('invalid tag names and control characters are never workflow outputs', () => {
  for (const invalid of ['1.2', 'vv1.2.3', 'v1.2.3-01', '1.02.3', ' 1.2.3', '1.2.3\n', '1.2.3\ncreate=false']) {
    assert.equal(parseTag(invalid), null)
  }
})
