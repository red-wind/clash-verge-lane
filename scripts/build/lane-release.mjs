import { execFileSync } from 'node:child_process'

const stable = /^lane-(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/

export function planRelease(tags, current) {
  const existing = current.find((tag) => stable.test(tag))
  if (existing) return { version: existing.slice(5), publish: false }
  const versions = tags
    .map((tag) => tag.match(stable))
    .filter(Boolean)
    .map((match) => match.slice(1).map(Number))
    .sort(([a, b, c], [x, y, z]) => x - a || y - b || z - c)
  if (!versions.length) throw new Error('No stable Lane tag found')
  const [major, minor, patch] = versions[0]
  return { version: [major, minor, patch + 1].join('.'), publish: true }
}

if (import.meta.main) {
  const tags = (...args) =>
    execFileSync('git', ['tag', '--list', ...args, 'lane-*'], {
      encoding: 'utf8',
    }).split(/\r?\n/)
  const { version, publish } = planRelease(tags(), tags('--points-at', 'HEAD'))
  console.log('version=' + version)
  console.log('publish=' + publish)
}
