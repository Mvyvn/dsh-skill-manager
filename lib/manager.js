// One serialized command path for the settings UI, the picker and the agent tools.
import { createHash, randomUUID } from 'node:crypto'
import { lstat, mkdir, open, readFile, rename, unlink } from 'node:fs/promises'
import { isAbsolute, join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { changeFiles, scanSkills, previewUpload } from './files.js'
import { computeVisibleNames, resolveSessionGroupId } from './scope-engine.js'

const OFF = '__all_off__', ON = '__all_on__', GUIDE = 'skill-grouping'
const reserved = new Set([OFF, ON, '__proto__', 'constructor', 'prototype'])
const fileActions = new Set(['delete', 'import', 'upload'])
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v)
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const managed = row => !row.invalid && !row.diskDisabled && row.name !== GUIDE

export class InputError extends Error {
  constructor(message, status = 400) { super(message); this.status = status }
}
function check(ok, reason) { if (!ok) throw new InputError(reason) }
function text(value, what, max = 128) {
  check(typeof value === 'string' && value.trim() && value.length <= max && !/[\x00-\x1f\x7f]/.test(value), `${what}为空、过长或包含控制字符`)
  return value.trim()
}
function sessionId(value) {
  const id = text(value, '会话 ID', 256)
  check(!reserved.has(id) && id !== 'undefined' && id !== 'null', '无效会话 ID')
  return id
}
function group(state, id) {
  const found = state.groups.find(g => g.id === id)
  check(found, '分组不存在，请刷新')
  return found
}
function validateMembers(entries) {
  check(Array.isArray(entries), '分组成员应为数组')
  const names = new Set()
  return entries.map(item => {
    const s = typeof item === 'string' ? { name: item } : item
    check(object(s) && (s.enabled === undefined || typeof s.enabled === 'boolean'), '无效成员状态')
    const name = text(s.name, '技能名', 256)
    check(!names.has(name), `重复成员：${name}`)
    names.add(name)
    return { ...s, name, enabled: s.enabled !== false }
  })
}
function decode(raw, defaults) {
  check(object(raw), '配置必须是对象')
  const state = { ...defaults, ...raw }
  check(Array.isArray(state.sourceDirs) && state.sourceDirs.every(d => typeof d === 'string' && isAbsolute(d)), '来源目录必须是绝对路径')
  check(typeof state.importTarget === 'string' && resolve(state.importTarget) === defaults.importTarget, '导入目标不是当前 DSH 的技能目录，请核对配置')
  check(Array.isArray(state.groups) && object(state.perSessionGroups), '分组或会话配置格式错误')
  const ids = new Set()
  for (const g of state.groups) {
    check(object(g) && text(g.id, '分组 ID') === g.id && !ids.has(g.id) && !reserved.has(g.id), '分组 ID 冲突或使用了保留字')
    ids.add(g.id)
    g.name = text(g.name || g.id, '组名')
    g.skills = validateMembers(g.skills ?? [])
  }
  state.defaultGroup = state.defaultGroup === '' ? null : state.defaultGroup
  check(state.defaultGroup === null || state.defaultGroup === OFF || ids.has(state.defaultGroup), '默认分组不存在')
  for (const [key, id] of Object.entries(state.perSessionGroups)) {
    sessionId(key)
    if (Array.isArray(id)) {
      check(id.length > 0 && id.every(k => ids.has(k)) && new Set(id).size === id.length, '会话分组组合无效')
      continue
    }
    check(id === ON || id === OFF || ids.has(id) || id === null || id === '', '会话引用了不存在的分组')
  }
  return state
}

async function atomicWrite(path, data) {
  const tmp = `${path}.${randomUUID()}.tmp`
  const fd = await open(tmp, 'wx', 0o600)
  try {
    try { await fd.writeFile(JSON.stringify(data, null, 2) + '\n'); await fd.sync() }
    finally { await fd.close() }
    await rename(tmp, path)
  } catch (error) {
    await unlink(tmp).catch(() => {})
    throw error
  }
}
// Do not break an existing lock based on age: the other process may be importing.
async function withLock(path, fn) {
  const deadline = Date.now() + 10000
  let fd
  while (!fd) {
    try { fd = await open(path, 'wx', 0o600) }
    catch (e) {
      if (e.code !== 'EEXIST') throw e
      if (Date.now() >= deadline) throw new InputError(`配置正在写入，请稍后重试。若持续发生请核对锁文件 ${path}`, 409)
      await delay(60 + Math.random() * 80)
    }
  }
  try { await fd.writeFile(`${process.pid}\n`); return await fn() }
  finally {
    await fd.close().catch(console.warn)
    await unlink(path).catch(console.warn)
  }
}

const pinFirst = (a,b) => Number(!!b.pinned) - Number(!!a.pinned)
function appearance(g, args) {
  if (args.icon !== undefined) {
    check(['stack','code','book','pen','chip','star'].includes(args.icon), '无效图标')
    g.icon = args.icon
  }
  if (args.color !== undefined) {
    check(['blue','teal','violet','amber','rose','slate'].includes(args.color), '无效配色')
    g.color = args.color
  }
  if (args.pinned !== undefined) {
    check(typeof args.pinned === 'boolean', '无效置顶状态')
    g.pinned = args.pinned
  }
}
function mutate(s, method, args) {
  switch (method) {
    case 'reorder-groups': {
      check(Array.isArray(args.ids) && args.ids.length === s.groups.length && new Set(args.ids).size === args.ids.length, '请提供完整且不重复的分组顺序')
      s.groups = args.ids.map(id => group(s,id)).sort(pinFirst)
      break
    }
    case 'create-group': {
      const id = text(args.id, '分组 ID')
      check(!reserved.has(id) && !s.groups.some(g => g.id === id), '分组 ID 已存在或是保留字')
      s.groups.push({ id, name: text(args.name ?? id, '组名'), skills: validateMembers(args.skills ?? []) })
      appearance(s.groups.at(-1), args)
      s.groups.sort(pinFirst)
      return { ok: true, id }
    }
    case 'update-group': {
      const g = group(s, args.id)
      check(['name','skills','icon','color','pinned'].some(k => args[k] !== undefined), '缺少更新内容')
      appearance(g, args)
      s.groups.sort(pinFirst)
      if (args.name !== undefined) g.name = text(args.name, '组名')
      if (args.skills !== undefined) g.skills = validateMembers(args.skills)
      break
    }
    case 'delete-group': {
      const { id } = group(s, args.id)
      s.groups = s.groups.filter(g => g.id !== id)
      if (s.defaultGroup === id) s.defaultGroup = null
      for (const [key, value] of Object.entries(s.perSessionGroups)) {
        if (value === id) delete s.perSessionGroups[key]
        else if (Array.isArray(value) && value.includes(id)) {
          const remaining = value.filter(k => k !== id)
          if (!remaining.length) delete s.perSessionGroups[key]
          else s.perSessionGroups[key] = remaining.length === 1 ? remaining[0] : remaining
        }
      }
      if (s.lastActive === id) s.lastActive = s.defaultGroup
      break
    }
    case 'set-default-group':
    case 'set-session-group': {
      if (args.groupIds !== undefined) {
        const ids = args.groupIds
        check(method === 'set-session-group' && args.groupId === undefined && Array.isArray(ids) && ids.length > 0 && ids.length <= s.groups.length, '请选择一个或多个普通分组')
        const valid = new Set(s.groups.map(g => g.id))
        check(new Set(ids).size === ids.length && ids.every(k => valid.has(k)), '分组重复或已删除，请重新选择')
        s.perSessionGroups[sessionId(args.sessionId)] = ids.length === 1 ? ids[0] : [...ids]
        break
      }
      const id = args.groupId
      check(typeof id === 'string', '缺少分组 ID')
      if (id && id !== OFF && id !== ON) group(s, id)
      if (method === 'set-default-group') s.defaultGroup = !id || id === ON ? null : id
      else {
        const key = sessionId(args.sessionId)
        if (!id) delete s.perSessionGroups[key]
        else s.perSessionGroups[key] = id
      }
      break
    }
    default: throw new InputError('未知操作')
  }
  return { ok: true }
}

export function createManager({ dshHome, defaultAgentSkills, insights, translations, scan = scanSkills, files = changeFiles, save = atomicWrite, info = () => null }) {
  const path = join(dshHome, 'skill-mgmt.json')
  const target = resolve(dshHome, 'skills')
  const defaults = { sourceDirs: [defaultAgentSkills, target], importTarget: target, groups: [], defaultGroup: null, perSessionGroups: {} }
  let state, rows, stamp, dataKey, configKey, generation = 0, checkedAt = 0, scannedAt = 0
  let queue = Promise.resolve()
  function serial(fn) {
    const run = queue.then(fn)
    queue = run.catch(() => {})
    return run
  }
  function publish(next, catalog, token) {
    const key = hash(next)
    const index = hash(catalog)
    if (key !== configKey || index !== dataKey) generation++
    state = next; rows = catalog; configKey = key; dataKey = index; stamp = token
    checkedAt = Date.now()
  }
  async function readState() {
    let raw
    try { raw = await readFile(path, 'utf8') }
    catch (e) {
      if (e.code === 'ENOENT' && stamp == null) return structuredClone(defaults)
      throw e
    }
    try { return decode(JSON.parse(raw.replace(/^\uFEFF/, '')), defaults) }
    catch (e) { throw new InputError(`配置读取失败，原文件已保留：${e.message}`, 409) }
  }
  async function refresh(forceScan = false, locked = false) {
    const stat = await lstat(path, { bigint: true }).catch(e => { if (e.code !== 'ENOENT') throw e })
    check(!stat || stat.isFile(), '配置路径必须是普通文件')
    const token = stat && `${stat.ino}:${stat.mtimeNs}:${stat.size}`
    const next = !state || locked || stamp !== token ? await readState() : state
    const changed = state !== next && (!state || next.fileRevision !== state.fileRevision || hash(next.sourceDirs) !== hash(state.sourceDirs))
    let catalog = rows
    if (!rows || changed || forceScan || Date.now() - scannedAt >= 30000) {
      catalog = await scan(next)
      scannedAt = Date.now()
    }
    if (catalog !== rows || next !== state) publish(next, catalog, token)
    else checkedAt = Date.now()
  }
  // Do not invalidate an editor draft just because a different session changed its picker.
  function revision() {
    const { perSessionGroups, ...editable } = state
    return hash([editable, dataKey])
  }
  function hidden(groupId) {
    const names = rows.filter(managed).map(s => s.name)
    const visible = computeVisibleNames(state, names, groupId, OFF)
    return new Set(names.filter(n => !visible.has(n)))
  }
  function session(key) {
    const id = sessionId(key)
    const activeGroup = resolveSessionGroupId(state, id)
    return { sessionId: id, activeGroup, fromOverride: Object.hasOwn(state.perSessionGroups, id) && !!state.perSessionGroups[id],
      defaultGroup: state.defaultGroup, engine: 'scope', groups: state.groups, hiddenCount: hidden(activeGroup).size,
      eligible: rows.filter(r => managed(r) && !r.protected).map(r => r.name) }
  }
  let pending
  async function discard() {
    if (!pending) return
    const old = pending
    clearTimeout(old.timer); pending = null
    await old.tx.commit().catch(e => console.warn('技能备份清理失败', e.message))
  }
  async function undo(args) {
    const record = pending
    check(record && record.token === args.token && Date.now() < record.expires, '撤销已过期')
    if (record.revision !== revision()) throw new InputError('配置或目录已有新更改，未撤销',409)
    clearTimeout(record.timer); pending = null
    let restore
    try {
      restore = await record.tx.reverse()
      const next = { ...record.before, perSessionGroups: state.perSessionGroups, fileRevision: randomUUID() }
      const catalog = await scan(next)
      await save(path,next)
      publish(next,catalog,'committed')
    } catch (e) {
      if (restore) await restore()
      throw new InputError(`撤销中止，临时备份保留：${e.message}`,409)
    }
    await record.tx.commit().catch(e => console.warn('撤销清理失败',e.message))
    return { ok: true }
  }
  async function write(method, args) {
    await mkdir(dshHome, { recursive: true })
    return withLock(path + '.lock', async () => {
      await refresh(fileActions.has(method) || method === 'undo-files', true)
      if (method === 'undo-files') return undo(args)
      if (args.revision !== undefined && args.revision !== revision()) throw new InputError('数据已被其他操作更新，请刷新后再保存', 409)
      const before = state, next = structuredClone(state)
      let transaction, result, catalog = rows
      try {
        if (fileActions.has(method)) {
          check(args.overwrite === undefined || typeof args.overwrite === 'boolean', '无效覆盖选项')
          transaction = await files(next, method, args)
          const { reports } = transaction
          const changed = new Set(reports.filter(r => r.ok).map(r => r.name))
          if (changed.size) {
            if (method === 'delete') {
              for (const g of next.groups) g.skills = g.skills.filter(s => !changed.has(s.name))
              if (object(next.disabled)) for (const name of changed) delete next.disabled[name]
            }
            next.fileRevision = randomUUID()
            catalog = await scan(next)
          }
          result = method === 'import' ? reports : { ok: changed.size > 0, count: changed.size, total: reports.length, reports }
        } else result = mutate(next, method, args)
        if (hash(next) !== configKey) {
          await save(path, next)
          publish(next, catalog, 'committed')
        }
      } catch (e) {
        if (transaction) await transaction.rollback()
        throw e
      }
      if (transaction && transaction.reports.some(r => r.ok)) {
        await discard()
        if (args.reversible === true) {
          const token = randomUUID(), expires = Date.now() + 60000
          const timer = setTimeout(() => serial(async () => { if (pending?.token === token) await discard() }),60000)
          timer.unref()
          pending = { token, expires, timer, before, tx: transaction, revision: revision() }
          return { ok:true, reports:transaction.reports, undo:{token,expires} }
        }
      }
      if (transaction) {
        try { await transaction.commit() }
        catch (e) {
          // The configuration is already durable. Report cleanup separately;
          // never invite a second destructive operation by claiming it failed.
          transaction.reports.push({ ok: false, name: '临时备份', reason: `更改已保存，清理失败：${e.message}` })
          if (!Array.isArray(result)) result.total = transaction.reports.length
        }
      }
      if (method === 'set-session-group') return { ok: true, ...session(args.sessionId) }
      if (method === 'set-default-group') return { ok: true, defaultGroup: state.defaultGroup, disabledCount: hidden(state.defaultGroup).size }
      return result
    })
  }
  async function execute(method, args, caller) {
    check(object(args), '参数必须是对象')
    if (method === 'translation-language') {
      check(translations && typeof args.language === 'string', '请选择翻译语言')
      await refresh()
      return translations.snapshot(rows,args.language)
    }
    if (method === 'preview-skill') {
      await refresh()
      const row = rows.find(r => r.name === args.name && !r.invalid && !r.diskDisabled)
      check(row && insights, '找不到技能，请刷新后重试')
      return insights.preview(row)
    }
    if (method === 'preview-upload') {
      await refresh(true)
      if (args.revision !== revision()) throw new InputError('技能目录已更新，请刷新后再上传', 409)
      try { return previewUpload(args.files, rows) }
      catch (e) { throw new InputError(e.message) }
    }
    if (!['scan', 'get-library', 'get-config', 'list-groups', 'get-session'].includes(method)) return write(method, args)
    await refresh(method === 'scan' || method === 'get-library')
    if (method === 'get-session') return session(args.sessionId)
    if (method === 'list-groups') return state.groups
    // Settings show default policy. The tool reports the calling session instead.
    const disabled = hidden(caller ? resolveSessionGroupId(state, caller) : state.defaultGroup)
    const list = () => rows.map(row => ({ ...row, disabled: disabled.has(row.name) }))
    if (method === 'scan') return list()
    const cfg = { dshHome, defaultAgentSkills, importTarget: state.importTarget, sourceDirs: state.sourceDirs,
      groups: state.groups, defaultGroup: state.defaultGroup, revision: revision(), engine: 'scope',
      rpc: 'api-fetch-route', scopeEngine: info(), disabledCount: disabled.size, version: '2.3.0' }
    if (method !== 'get-library') return cfg
    cfg.usage = await insights?.stats() ?? { since: Date.now(), items: {} }
    if (translations) cfg.translation = await translations.snapshot(rows).catch(() => null)
    return { cfg, rows: list() }
  }
  return {
    ready: () => serial(async () => { if (!state || Date.now() - checkedAt > 1000) await refresh() }),
    getState: () => state, getRevision: () => generation,
    scanManagedSkills: async () => rows.filter(managed),
    async call(method, args = {}, caller) {
      // Never hold the registry's serial queue during a model round trip.
      if (method === 'translate-skill') {
        const row = await serial(async () => {
          check(translations && object(args), '翻译服务不可用')
          await refresh()
          return rows.find(r => !r.invalid && !r.diskDisabled && r.name === args.name)
        })
        return translations.get(row,args.language)
      }
      return serial(async () => structuredClone(await execute(method, args, caller)))
    },
  }
}
