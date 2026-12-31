// Session visibility for DSH 0.3: one borrowed provider per active Agent, not one
// runtime registration (and registry-wide invalidation) per hidden skill.
import path from 'node:path'

export const SCOPE_UNKNOWN = null
const PROVIDER = 'dsh-skill-manager'
const LOCAL = new Set(['user-dsh', 'user-agents', 'custom'])
const HIDDEN = Object.freeze({ modelInvocable: false, userInvocable: false })

export function computeVisibleNames(state, managedNames, groupId, allOffSentinel = '__all_off__') {
  const all = new Set(managedNames)
  if (groupId === allOffSentinel) return new Set()
  if (!groupId || groupId === '__all_on__') return all
  const ids = new Set(Array.isArray(groupId) ? groupId : [groupId])
  const groups = (state.groups || []).filter(g => ids.has(g?.id))
  if (!groups.length && !Array.isArray(groupId)) return all
  const visible = new Set()
  for (const group of groups) {
    for (const entry of group.skills || []) {
      if (entry && entry.enabled !== false && all.has(entry.name)) visible.add(entry.name)
    }
  }
  return visible
}

export function resolveSessionGroupId(state, sessionId) {
  const overrides = state.perSessionGroups || {}
  const own = Object.hasOwn(overrides, sessionId) && overrides[sessionId]
  return own || state.defaultGroup || null
}

export function planSync(managedNames, visibleNames, shadowedNames) {
  const managed = new Set(managedNames)
  const visible = new Set(visibleNames)
  const shadowed = new Set(shadowedNames)
  return {
    toHide: [...managed].filter(name => !visible.has(name) && !shadowed.has(name)),
    toShow: [...shadowed].filter(name => !managed.has(name) || visible.has(name)),
  }
}

export function shadowBody(name) {
  return `# ${name}（当前分组已停用）\n\n请在技能管理中启用该技能，或切换分组。\n`
}

function pathKey(file) {
  const key = path.resolve(file)
  return process.platform === 'win32' ? key.toLowerCase() : key
}

function managedPaths(rows, exemptions) {
  const result = new Map()
  for (const row of rows) {
    if (!row?.name || row.invalid || row.diskDisabled || exemptions.has(row.name)) continue
    let files = row.paths || []
    if (!files.length && row.sourceDir && row.dirName) {
      files = [path.join(row.sourceDir, row.dirName, row.flat ? '' : 'SKILL.md')]
    }
    result.set(row.name, files.map(pathKey).sort())
  }
  return result
}

function matchesLocalFile(skill, hidden) {
  if (!LOCAL.has(skill.source) || skill.resourceBase?.host || !hidden.has(skill.name)) return false
  const files = hidden.get(skill.name)
  // A custom root can be completely unrelated to the user's skill library.
  if (!skill.path || !files.length) return skill.source !== 'custom'
  return files.includes(pathKey(skill.path))
}

function equalPolicy(previous, next) {
  if (previous.size !== next.size) return false
  for (const [name, files] of next) {
    const old = previous.get(name)
    if (!old || old.length !== files.length || files.some((file, i) => file !== old[i])) return false
  }
  return true
}

export function createScopeEngine(options) {
  const { ctx, getState, getRevision, scanManagedSkills, scopeOf, scopeParentOf,
    ready = async () => {}, alwaysVisibleNames = () => [], warn = console.warn } = options
  const guide = options.oldGuideDescription && options.guide?.name === 'skill-grouping' ? options.guide : null
  const skills = ctx.get('skills')
  const records = new Map() // object identity, even if a resumed agent reuses a session id
  let started = false, stopped = false
  let available = SCOPE_UNKNOWN, generation = 0, cache = null
  let lastReason = 'startup', lastSyncMs = null, failures = 0, attachError = null

  function supported() {
    return typeof skills?.snapshot === 'function' && typeof scopeParentOf === 'function' && typeof scopeOf === 'function'
  }

  function issue(record, field, error) {
    const message = String(error?.message ?? error)
    failures++
    if (record[field] !== message) warn('scope: ' + message)
    record[field] = message
  }

  // An invalidated in-flight scan must never overwrite the next revision.
  function managed(revision) {
    if (cache?.revision === revision) return cache.pending
    const slot = { revision }
    cache = slot
    slot.pending = Promise.resolve().then(scanManagedSkills).then(rows => {
      slot.paths = managedPaths(rows, new Set(['skill-grouping', ...alwaysVisibleNames()]))
      return slot.paths
    }).catch(error => {
      if (cache === slot) cache = null
      throw error
    })
    return slot.pending
  }

  function hiddenFor(paths, groupId) {
    const visible = computeVisibleNames(getState(), paths.keys(), groupId)
    return new Map([...paths].filter(([name]) => !visible.has(name)))
  }

  // DSH calls list() on a catalog cache miss, passing the actual cwd/host of
  // this lookup. Only query the *parent* layer. Querying the agent itself would
  // recurse and could also preserve stale shadows after a project change.
  async function list(record, { cwd, host, signal }) {
    if (record.closed || (!record.hidden.size && !guide)) return []
    const sequence = ++record.sequence
    try {
      const parent = scopeParentOf(record.agent)
      if (parent === record.agent) throw new Error('检测到循环技能作用域')
      const snapshot = await skills.snapshot({ scope: parent, cwd, host, signal })
      if (record.closed || signal?.aborted) return []
      const candidates = snapshot.skills.filter(s => matchesLocalFile(s, record.hidden)).map(summary => ({
        ...summary, provider: PROVIDER, invocation: HIDDEN,
        // Within the agent layer, defer to any real project or runtime entry.
        rank: Number.MAX_SAFE_INTEGER, locator: summary.name,
      }))
      if (sequence === record.sequence) {
        record.shadowed = candidates.length
        record.discoveryError = snapshot.complete ? null : '技能目录尚未完整加载，将自动重试'
      }
      // The old installer wrote a guide to the user root, which may outrank
      // the bundled one. Only replace that precise legacy signature in memory.
      if (guide) {
        const old = snapshot.skills.find(s => s.name === guide.name && !s.resourceBase?.host &&
          (s.source === 'user-dsh' || s.source === 'user-agents') && s.description === options.oldGuideDescription)
        if (old) candidates.push({
          name: guide.name, description: guide.description, source: 'runtime', invocation: old.invocation,
          provider: PROVIDER, rank: Number.MAX_SAFE_INTEGER, locator: guide.name,
        })
      }
      // Incomplete observations are deliberately not cacheable in DSH.
      return { candidates, complete: snapshot.complete === true }
    } catch (error) {
      if (!signal?.aborted && !record.closed && sequence === record.sequence) issue(record, 'discoveryError', error)
      throw error // DSH isolates provider failures and retries on the next read
    }
  }

  function publish(record, hidden) {
    if (equalPolicy(record.hidden, hidden) && (record.unregister || !guide)) return
    const previous = record.hidden
    record.hidden = hidden
    record.sequence++
    record.shadowed = 0
    record.discoveryError = null
    try {
      if (!record.unregister) {
        record.unregister = record.api.registerProvider(control => {
          record.invalidate = control.invalidate
          return {
            name: PROVIDER,
            list: lookup => list(record, lookup),
            get: async candidate => ({ ...candidate, content: candidate.name === guide?.name ? guide.content : shadowBody(candidate.name) }),
          }
        })
      } else {
        record.invalidate()
      }
    } catch (error) {
      record.hidden = previous
      throw error
    }
  }

  function attach(agent) {
    if (!supported() || scopeOf(agent.ctx) !== agent) throw new Error('当前 Agent 缺少独立技能作用域，已跳过分组同步')
    const api = agent.ctx.get('skills')
    if (typeof api?.registerProvider !== 'function') throw new Error('Agent 技能服务不支持 registerProvider')
    const record = { agent, api, hidden: new Map(), shadowed: 0, sequence: 0, queue: Promise.resolve() }
    record.dispose = agent.ctx.effect(() => () => {
      record.closed = true
      records.delete(agent)
      record.unregister?.()
    }, 'dsh-skill-manager: session policy')
    records.set(agent, record)
    return record
  }

  async function sync(record, signal, reason) {
    if (record.closed || signal?.aborted) return
    await ready()
    const id = record.agent.session?.id ?? record.agent.id
    // A concurrent config/file change during the scan gets a fresh attempt.
    // Bound retries so rapid external edits never block an agent step forever.
    for (let attempt = 0; attempt < 3; attempt++) {
      if (record.closed || signal?.aborted) return
      const revision = getRevision(), epoch = generation
      const groupId = resolveSessionGroupId(getState(), id)
      if (!record.error && record.epoch === epoch && record.revision === revision && record.groupId === groupId) return
      const start = Date.now()
      const paths = await managed(revision)
      if (record.closed || signal?.aborted) return
      if (epoch !== generation || revision !== getRevision()) continue
      publish(record, hiddenFor(paths, groupId))
      Object.assign(record, { epoch, revision, groupId, error: null })
      available = true
      lastReason = reason
      lastSyncMs = Date.now() - start
      return
    }
    throw new Error('技能配置持续变化，将在下一步重试')
  }

  async function schedule({ agent, signal }, reason) {
    if (stopped || signal?.aborted || !(agent?.session?.id ?? agent?.id)) return
    let record
    try {
      record = records.get(agent) ?? attach(agent)
      attachError = null
    } catch (error) {
      if (!records.size) available = false
      attachError = String(error?.message ?? error)
      failures++
      warn('scope: ' + attachError)
      return
    }
    record.queue = record.queue.then(() => sync(record, signal, reason)).catch(error => {
      if (!record.closed && !signal?.aborted) issue(record, 'error', error)
    })
    await record.queue
  }

  return {
    get available() { return available },
    optimistic: supported,
    info() {
      const live = [...records.values()]
      const errors = live.map(r => r.error || r.discoveryError).filter(Boolean)
      if (attachError) errors.push(attachError)
      return {
        available, sessions: live.length, shadowed: live.reduce((n, r) => n + r.shadowed, 0),
        lastReason, lastSyncMs, probed: available !== SCOPE_UNKNOWN,
        failures, degraded: errors.length > 0, lastError: errors.at(-1) ?? null,
      }
    },
    hiddenCountFor(groupId) {
      if (!cache?.paths || cache.revision !== getRevision()) return null
      return hiddenFor(cache.paths, groupId).size
    },
    markAllDirty() { generation++ },
    invalidateScan() { cache = null; generation++ },
    start() {
      if (started) return
      started = true
      ctx.on('agent/created', payload => schedule(payload, 'agent/created'))
      ctx.on('agent/pre-step', async (payload, next) => {
        await schedule(payload, 'agent/pre-step')
        return next()
      })
      ctx.effect(() => () => {
        stopped = true
        cache = null
        for (const record of [...records.values()]) record.dispose()
      }, 'dsh-skill-manager: session cleanup')
    },
  }
}
