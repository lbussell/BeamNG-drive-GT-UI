import { gitVersion, parseTag } from './version.mjs'

// The workflow can cut a new version or publish the current Git version.
const current = gitVersion(process.cwd())
const release = parseTag(process.argv[2] || current.version)
if (!release) throw new Error('Expected a version such as 0.1.0 or v0.1.0-rc.1')

const reuse = current.tag && current.version === release.raw
if (current.tag && !reuse && release.compare(current.version) <= 0) {
  throw new Error(`This commit already has tag ${current.tag}. Choose a higher version or leave the input blank.`)
}

console.log('tag=' + (reuse ? current.tag : 'v' + release.raw))
console.log('create=' + !reuse)
console.log('prerelease=' + (release.prerelease.length > 0))
