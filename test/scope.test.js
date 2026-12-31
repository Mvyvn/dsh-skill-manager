import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { createRequire } from 'node:module'
import { computeVisibleNames, createScopeEngine, planSync, resolveSessionGroupId } from '../lib/scope-engine.js'

const invocation = { modelInvocable: true, userInvocable: true }
const item = (name, source = 'user-dsh', extra = {}) => ({ name, description: name, source, invocation, ...extra })
const row = name => ({ name, sourceDir: '/library', dirName: name })
const file = name => path.resolve('/library', name, 'SKILL.md')

test('多个组的启用成员取并集，去重且忽略缺失及全禁用项', () => {
  const state = {groups:[
    {id:'a',skills:[{name:'one'},{name:'both'},{name:'two',enabled:false}]},
    {id:'b',skills:[{name:'two'},{name:'both'},{name:'absent'},{name:'off',enabled:false}]},
  ]}
  const all = ['one','two','both','off','extra']
  for (const ids of [['a','b'],['b','a']]) assert.deepEqual(computeVisibleNames(state,all,ids),new Set(['one','two','both']))
})

function fixture(options = {}) {
  const events = new Map()
  const state = { defaultGroup: '__all_off__', perSessionGroups: {}, groups: [] }
  const stats = { scans: 0, revision: 0, reads: 0, registrations: 0, invalidations: 0, next: 0 }
  const api = {
    snapshot: async lookup => {
      stats.reads++
      assert.equal(lookup.scope, parent)
      return { complete: true, skills: [item('a'), item('b')] }
    },
    get: () => assert.fail('no skill body reads during discovery'),
  }
  const parent = {}
  const ctx = { on: (event, fn) => events.set(event, fn), get: () => api, effect: fn => events.set('cleanup', fn()) }
  const engine = createScopeEngine({
    ctx, getState: () => state, getRevision: () => stats.revision,
    scanManagedSkills: async () => { stats.scans++; return [row('a'), row('b'), row('skill-grouping')] },
    scopeOf: context => context.agent, scopeParentOf: () => parent, warn: () => {}, ...options,
  })
  engine.start()
  function agent(id) {
    let provider
    const scoped = {
      registerProvider(create) {
        assert.equal(provider, undefined)
        stats.registrations++
        provider = create({ invalidate: () => stats.invalidations++ })
        return () => { provider = undefined }
      },
    }
    const instance = { id: 'transport-' + id, session: { id } }
    instance.ctx = {
      agent: instance, get: () => scoped,
      effect: fn => (instance.dispose = fn()),
    }
    instance.attach = () => events.get('agent/created')({ agent: instance })
    instance.step = signal => events.get('agent/pre-step')({ agent: instance, signal }, () => ++stats.next)
    instance.provider = () => provider
    instance.list = async (lookup = {}) => {
      const out = await provider?.list(lookup)
      return out?.candidates || out || []
    }
    instance.names = async () => (await instance.list()).map(s => s.name)
    return instance
  }
  return { agent, state, stats, engine, api, parent, stop: () => events.get('cleanup')() }
}

test('overrides distinguish inherit, all-on, and all-off; invalid entries never add managed names', () => {
  const state = { defaultGroup: 'work', perSessionGroups: { a: '', b: '__all_on__', c: '__all_off__' },
    groups: [{ id: 'work', skills: [{ name: 'a' }, { name: 'b', enabled: false }, { name: 'unknown' }] }] }
  const visible = id => [...computeVisibleNames(state, ['a', 'b'], resolveSessionGroupId(state, id))]
  assert.deepEqual(visible('a'), ['a'])
  assert.deepEqual(visible('b'), ['a', 'b'])
  assert.deepEqual(visible('c'), [])
  assert.deepEqual(visible('constructor'), ['a'])
  assert.deepEqual(planSync(['a', 'b'], ['a'], ['a', 'gone']), { toHide: ['b'], toShow: ['a', 'gone'] })
})

test('shares scans across sessions; one provider per agent and no publish on unchanged steps', async () => {
  const { agent, state, stats, engine } = fixture()
  state.groups = [{ id: 'work', skills: [{ name: 'b' }] }]
  state.perSessionGroups.b = 'work'
  const a = agent('a'), b = agent('b')
  await Promise.all([a.attach(), b.attach(), a.step(), a.step()])
  assert.equal(stats.scans, 1)
  assert.equal(stats.registrations, 2)
  assert.equal(stats.invalidations, 0)
  assert.equal(stats.next, 2)
  assert.equal(engine.hiddenCountFor('__all_off__'), 2)
  assert.deepEqual(await a.names(), ['a', 'b'])
  assert.deepEqual(await b.names(), ['a'])
  assert.equal(engine.info().shadowed, 3)
  const candidate = (await b.list())[0]
  assert.equal(candidate.provider, b.provider().name)
  assert.deepEqual(candidate.invocation, { modelInvocable: false, userInvocable: false })
  assert.match((await b.provider().get(candidate)).content, /停用/)
  state.perSessionGroups.a = '__all_on__'
  stats.revision++
  await Promise.all([a.step(), b.step()])
  assert.deepEqual(await a.names(), [])
  assert.deepEqual(await b.names(), ['a'])
  assert.equal(stats.invalidations, 1)
  assert.equal(stats.scans, 2)
})

test('lookup uses parent winner, real cwd/host and local paths, not a stale same-name shadow', async () => {
  const rows = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'skill-grouping'].map(row)
  rows[0].paths = [file('a'), '/second/a/SKILL.md']
  rows[6].flat = true; rows[6].dirName = 'flat.md'; rows[7].diskDisabled = true; rows[8].invalid = true
  const { agent, api, parent } = fixture({ scanManagedSkills: async () => rows })
  api.snapshot = async ({ scope, cwd, host }) => {
    assert.equal(scope, parent)
    assert.equal(host, 'remote')
    return { complete: true, skills: [
      item('a', cwd === '/project' ? 'project-dsh' : 'user-dsh', { path: '/second/a/SKILL.md' }),
      item('b', 'project-agents'), item('c', 'runtime'), item('d', 'bundled'),
      item('e', 'custom', { path: '/other/SKILL.md' }),
      item('f', 'user-agents', { resourceBase: { kind: 'directory', host: 'remote' } }),
      item('g', 'custom', { path: path.resolve('/library/flat.md') }),
      item('h'), item('i'), item('skill-grouping'),
    ] }
  }
  const a = agent('a')
  await a.attach()
  const names = async cwd => (await a.list({ cwd, host: 'remote' })).map(s => s.name)
  assert.deepEqual(await names('/home'), ['a', 'g'])
  assert.deepEqual(await names('/project'), ['g'])
})

test('legacy guide replacement requires exact description and local user source, even on all-on', async () => {
  const guide = { name: 'skill-grouping', description: 'new', content: 'body' }
  const { agent, api, state } = fixture({ guide, oldGuideDescription: 'old' })
  state.defaultGroup = null
  const a = agent('a')
  await a.attach()
  const old = item(guide.name, 'user-agents', { description: 'old' })
  api.snapshot = async () => ({ complete: true, skills: [old] })
  const [candidate] = await a.list()
  assert.equal((await a.provider().get(candidate)).content, 'body')
  assert.deepEqual(candidate.invocation, invocation)
  old.description = 'edited'
  assert.deepEqual(await a.list(), [])
  old.description = 'old'; old.source = 'project-dsh'
  assert.deepEqual(await a.list(), [])
})

test('invalidation during scan does not publish stale same-length results', async () => {
  let finish, begin, calls = 0
  const started = new Promise(resolve => { begin = resolve })
  const { engine, agent } = fixture({ scanManagedSkills: () => {
    if (++calls > 1) return [row('b')]
    begin()
    return new Promise(resolve => { finish = resolve })
  } })
  const a = agent('a')
  const first = a.attach()
  await started
  engine.invalidateScan()
  await agent('b').attach()
  finish([row('a')])
  await first
  assert.deepEqual(await a.names(), ['b'])
  assert.equal(calls, 2)
})

test('startup, scan, registration and incomplete discovery failures are visible and retried', async () => {
  let initial = true, failScan = true
  const { agent, engine, api } = fixture({ ready: async () => {
    if (initial) { initial = false; throw Error('initializing') }
  }, scanManagedSkills: async () => {
    if (failScan) { failScan = false; throw Error('scan') }
    return [row('a')]
  } })
  const a = agent('a')
  await a.attach()
  assert.equal(engine.info().lastError, 'initializing')
  assert.equal(await a.step(), 1)
  assert.equal(engine.info().lastError, 'scan')
  const service = a.ctx.get(), register = service.registerProvider
  service.registerProvider = () => { throw Error('registration') }
  await a.step()
  assert.equal(engine.info().lastError, 'registration')
  service.registerProvider = register
  await a.step()
  assert.equal(engine.info().degraded, false)
  api.snapshot = async () => ({ complete: false, skills: [item('a')] })
  assert.equal((await a.provider().list({})).complete, false)
  assert.equal(engine.info().degraded, true)
  api.snapshot = async () => ({ complete: true, skills: [] })
  assert.deepEqual(await a.list(), [])
  assert.equal(engine.info().degraded, false)
})

test('scope mismatch never registers globally; provider never queries its own scope', async () => {
  const first = fixture({ scopeOf: () => null })
  assert.equal(await first.agent('x').step(), 1)
  assert.equal(first.stats.registrations, 0)
  assert.equal(first.engine.info().degraded, true)
  const second = fixture({ scopeParentOf: agent => agent })
  const a = second.agent('a')
  await a.step()
  await assert.rejects(a.list(), /循环/)
  assert.equal(second.stats.reads, 0)
})

test('dispose on either owner removes only that agent, including pending work and same-id resumes', async () => {
  const { engine, agent, stop } = fixture()
  const old = agent('a'), resumed = agent('a')
  await old.attach(); await resumed.attach()
  old.dispose()
  assert.equal(old.provider(), undefined)
  assert.equal(engine.info().sessions, 1)
  assert.deepEqual(await resumed.names(), ['a', 'b'])
  const pending = agent('pending')
  const inFlight = pending.attach()
  stop()
  await inFlight
  assert.equal(engine.info().sessions, 0)
  assert.equal(resumed.provider(), undefined)
  assert.equal(pending.provider(), undefined)
})

// Opt-in: run with the Desktop Electron executable in Node mode, in its own
// isolated Context. No profile, filesystem skill provider or user data needed.
test('DSH registry integration: two scopes, warm catalog, one invalidation and both disposal orders', {
  skip: process.env.DSH_SCOPE_INTEGRATION !== '1', timeout: 10000,
}, async t => {
  const load = createRequire(path.join(process.env.DSH_INSTALL_DIR, 'package.json'))
  const { Context } = load('@deepseek-ai/cordis')
  const { SkillRegistry } = load('@deepseek-ai/dsh-skill')
  const { createScope, scopeOf, scopeParentOf } = load('@deepseek-ai/dsh-scope')
  const ctx = new Context()
  t.after(() => ctx.fiber.dispose())
  await ctx.plugin(SkillRegistry)
  const preset = {}, ps = createScope(ctx, preset)
  const agents = ['a', 'b'].map(id => ({ id, session: { id } }))
  const scopes = agents.map(agent => {
    const scope = createScope(ctx, agent, { parent: preset })
    agent.ctx = scope.ctx
    return scope
  })
  const state = { defaultGroup: '__all_off__', perSessionGroups: { b: '__all_on__' } }
  const names = Array.from({ length: 117 }, (_, i) => row('a-' + i))
  let loads = 0, views = 0, events = 0
  const guide = { name: 'skill-grouping', source: 'runtime', description: 'new', content: 'new contents' }
  ps.ctx.get('skills').registerProvider(() => ({
    name: 'filesystem',
    async list({ cwd }) {
      views++
      const candidates = names.map(({ name }) => item(name, cwd === '/project' && name === 'a-1' ? 'project-dsh' : 'user-dsh', { path: file(name) }))
      candidates.push(item(guide.name, 'user-dsh', { description: 'old' }))
      return candidates.map(s => ({ ...s, provider: 'filesystem', rank: 400, locator: s.name }))
    },
    async get(c) { loads++; return { ...c, content: 'real' } },
  }))
  const skills = ctx.get('skills')
  ctx.on('skills/change', () => events++)
  let engine
  const plugin = ctx.plugin(Object.assign(function manager(context) {
    engine = createScopeEngine({ ctx: context, scopeOf, scopeParentOf, scanManagedSkills: async () => names,
      getState: () => state, getRevision: () => 0, guide, oldGuideDescription: 'old' })
    engine.start()
  }, { inject: ['skills'] }))
  await plugin
  for (const agent of agents) await ctx.serial('agent/created', { agent })
  const enabled = async (scope, cwd) => {
    const snap = await skills.snapshot({ scope, cwd })
    assert.ok(snap.complete)
    return snap.skills.filter(s => s.invocation.modelInvocable).length
  }
  const [a, b] = agents
  assert.equal(await enabled(a), 1)
  assert.equal(await enabled(b), 118)
  assert.equal(await enabled(a, '/project'), 2)
  assert.equal((await skills.get(guide.name, { scope: b })).content, guide.content)
  assert.equal(loads, 0)
  const reads = views
  for (let i = 0; i < 50; i++) {
    await ctx.waterfall('agent/pre-step', { agent: a }, async () => true)
    assert.equal(await enabled(a), 1)
  }
  assert.equal(views, reads)
  const before = events
  state.perSessionGroups.a = '__all_on__'
  await ctx.waterfall('agent/pre-step', { agent: a }, async () => true)
  assert.equal(await enabled(a), 118)
  assert.equal(events - before, 1)
  await scopes[1].dispose()
  assert.equal(engine.info().sessions, 1)
  await plugin.dispose()
  assert.equal(engine.info().sessions, 0)
  assert.equal((await skills.get(guide.name, { scope: a })).content, 'real')
  await scopes[0].dispose()
  await ps.dispose()
})
