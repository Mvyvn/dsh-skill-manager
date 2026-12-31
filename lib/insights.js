import { randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { lstat, mkdir, open, rename, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { readSkillPreview } from './files.js'

const valid = name => typeof name === 'string' && name.length <= 256 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)
const positive = n => Number.isSafeInteger(n) && n > 0
const maxBytes = 4 * 1024 * 1024

export function createInsights(ctx, dshHome) {
  const path = join(dshHome, 'skill-mgmt-usage.json'), lock = path + '.lock'
  const started = Date.now()
  let queue = Promise.resolve()
  async function read() {
    const file = await lstat(path).catch(e => { if (e.code !== 'ENOENT') throw e })
    if (!file) return { since: started, items: {} }
    if (!file.isFile() || file.nlink !== 1 || file.size > maxBytes) throw Error('无效的统计文件')
    const fd = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW || 0))
    try {
      const s = await fd.stat()
      if (s.dev !== file.dev || s.ino !== file.ino || s.size !== file.size || s.nlink !== 1) throw Error('统计文件已变更')
      const { since, items } = JSON.parse(await fd.readFile('utf8'))
      if (!positive(since) || !items || typeof items !== 'object' || Array.isArray(items)) throw Error('无效的统计数据')
      const result = { since, items: {} }
      for (const [name, entry] of Object.entries(items)) {
        if (!valid(name) || !positive(entry?.count) || !positive(entry.lastUsed)) throw Error('无效的统计条目')
        result.items[name] = { count: entry.count, lastUsed: entry.lastUsed }
      }
      return result
    } finally { await fd.close() }
  }
  async function record(name, time) {
    await mkdir(dshHome, { recursive: true })
    let owner
    for (let i = 0; !owner; i++) {
      try { owner = await open(lock, 'wx', 0o600) }
      catch (e) {
        if (e.code !== 'EEXIST' || i >= 40) throw e
        await delay(25)
      }
    }
    try {
      const data = await read()
      data.since = Math.min(started, data.since)
      const prev = Object.hasOwn(data.items, name) ? data.items[name] : null
      const count = (prev?.count ?? 0) + 1
      data.items[name] = { count, lastUsed: Math.max(time, prev?.lastUsed ?? 0) }
      const json = JSON.stringify(data)
      if (!positive(count) || Buffer.byteLength(json) > maxBytes) throw Error('统计文件已达上限')
      const tmp = `${path}.${randomUUID()}.tmp`
      const fd = await open(tmp, 'wx', 0o600)
      try {
        try { await fd.writeFile(json); await fd.sync() } finally { await fd.close() }
        await rename(tmp, path)
      } catch (e) { await unlink(tmp).catch(() => {}); throw e }
    } finally { await owner.close().finally(() => unlink(lock)) }
  }
  // The synchronous observer retains no session, request, or tool result.
  function observe(exec, result) {
    if (exec?.name !== 'skill' || result?.isError !== false) return
    const name = result.value?.name
    if (!valid(name) || name !== exec.arguments?.name) return
    const time = Date.now()
    queue = queue.then(() => record(name, time)).catch(() => console.warn('[dsh-skill-manager] 技能次数记录失败，请检查统计文件与锁'))
  }
  ctx.on('tools/result', observe)
  return {
    async stats() {
      await queue
      try { return await read() }
      catch { return { since: started, items: {}, unavailable: true } }
    },
    preview: readSkillPreview,
  }
}
