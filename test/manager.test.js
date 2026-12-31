import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile, rm, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createRequire } from 'node:module'
import { createManager } from '../lib/manager.js'
import { createRoute, registerTools } from '../lib/transport.js'

test('当前 DSH 的 defineTool 可编译所有工具参数', { skip: process.env.DSH_SCOPE_INTEGRATION !== '1' }, () => {
  const { defineTool } = createRequire(join(process.env.DSH_INSTALL_DIR, 'package.json'))('@deepseek-ai/dsh-tools')
  const names = new Set()
  registerTools({}, spec => names.add(defineTool(spec).name))
  assert.equal(names.size, 13)
})

const files = [{ path: 'folder/SKILL.md', content: '---\nname: example\ndescription: demo\n---\n# example' }]
test('组合隔离、重启保留、删组只移除一项及恢复跟随', async t => {
  const { rpc, create, post } = await fixture(t)
  for (const id of ['a','b','c']) await rpc('create-group',{ id })
  await rpc('set-default-group',{groupId:'c'})
  const set = groupIds => rpc('set-session-group',{sessionId:'first',groupIds})
  const get = (sessionId='first') => create().call('get-session',{sessionId})
  assert.deepEqual((await set(['a','b','c'])).activeGroup,['a','b','c'])
  assert.deepEqual((await get()).activeGroup,['a','b','c'])
  assert.equal((await get('other')).activeGroup,'c')
  for (const groupIds of [[],['a','a'],['a','__all_on__'],['b','absent'],['','a']]) {
    assert.equal((await post({method:'set-session-group',payload:{sessionId:'first',groupIds}})).status,400)
  }
  await rpc('delete-group',{id:'b'})
  assert.deepEqual((await get()).activeGroup,['a','c'])
  await rpc('delete-group',{id:'c'})
  assert.equal((await get()).activeGroup,'a')
  await rpc('delete-group',{id:'a'})
  assert.equal((await get()).fromOverride,false)
})

test('图标配色、复制、置顶与排序跨重载保持；拒绝部分顺序', async t => {
  const { rpc, create, post } = await fixture(t)
  const a = {id:'one', name:'One', icon:'chip', color:'teal', skills:[{name:'demo',enabled:false}]}
  await rpc('create-group',a)
  await rpc('create-group',{...a,id:'two',name:'Two'})
  await rpc('create-group',{id:'three'})
  await rpc('update-group',{id:'two', pinned:true})
  await rpc('reorder-groups',{ids:['three','one','two']})
  const g = await create().call('list-groups')
  assert.deepEqual(g.map(v=>v.id),['two','three','one'])
  assert.deepEqual(g[2],a); assert.equal(g[0].color,'teal')
  for (const ids of [['three'],['one','one','two'],['one','two','other']]) assert.equal((await post({method:'reorder-groups',payload:{ids}})).status,400)
  assert.equal((await post({method:'update-group',payload:{id:'one',color:'invalid'}})).status,400)
})

test('上传、覆盖、删除可撤销；恢复分组但保留新的会话选择', async t => {
  const { rpc, dshHome } = await fixture(t)
  const upload = () => rpc('upload',{files,reversible:true})
  const undo = result => rpc('undo-files',{token:result.undo.token})
  await undo(await upload()); assert.equal((await rpc('scan')).length,0)
  await upload()
  const path = join(dshHome,'skills','folder','SKILL.md')
  const changed = [{...files[0],content:files[0].content+'new'}]
  await undo(await rpc('upload',{files:changed,reversible:true,overwrite:true}))
  assert.equal(await readFile(path,'utf8'),files[0].content)
  await rpc('create-group',{id:'a',skills:['example']})
  const deletion = await rpc('delete',{names:['example'],reversible:true})
  await rpc('set-session-group',{sessionId:'one',groupId:'a'})
  await undo(deletion)
  assert.equal((await rpc('get-session',{sessionId:'one'})).activeGroup,'a')
  assert.equal((await rpc('list-groups'))[0].skills[0].name,'example')
  assert.equal(await readFile(path,'utf8'),files[0].content)
})

test('外部编辑资源后撤销被拦截，未删除用户修改', async t => {
  const { rpc, post, dshHome } = await fixture(t)
  const result = await rpc('upload',{files,reversible:true})
  const path = join(dshHome,'skills','folder','notes.txt')
  await writeFile(path,'external')
  assert.equal((await post({method:'undo-files',payload:result.undo})).status,409)
  assert.equal(await readFile(path,'utf8'),'external')
})
async function fixture(t) {
  const dshHome = await mkdtemp(join(tmpdir(), 'sm2-'))
  t.after(() => rm(dshHome, { recursive: true, force: true, maxRetries: 2 }))
  const create = options => createManager({ dshHome, defaultAgentSkills: join(dshHome, 'source'), ...options })
  const m = create(), route = createRoute(m), tools = {}
  registerTools(m, tool => { tools[tool.name] = args => tool.execute(args, { agent: { id: 'wrong', session: { id: 'one' } } }) })
  const post = body => route.fetch(new Request('http://localhost/api/skillmg', { method: 'POST', headers: { 'content-type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body) }))
  const rpc = async (method, payload) => {
    const res = await post({ method, payload }); const out = await res.json()
    assert.equal(res.status, 200, out.error); return out.result
  }
  return { dshHome, create, m, tools, post, rpc, config: join(dshHome, 'skill-mgmt.json') }
}

test('UI / 工具的数据一致，默认与会话覆盖可单独持久化及清除', async t => {
  const { create, rpc, tools } = await fixture(t)
  await tools.skillmg_upload({ files, overwrite: false })
  await rpc('set-default-group', { groupId: '__all_off__' })
  const session = await tools.skillmg_get_session()
  assert.equal(session.activeGroup, '__all_off__'); assert.equal(session.hiddenCount, 1); assert.equal(session.fromOverride, false)
  const { cfg, rows } = await rpc('get-library')
  assert.equal(rows[0].disabled, true)
  await tools.skillmg_set_session_group({ session_id: session.sessionId, group_id: '__all_on__' })
  assert.equal((await tools.skillmg_scan())[0].disabled, false)
  assert.equal((await rpc('scan'))[0].disabled, true)
  assert.equal((await create().call('get-session', { sessionId: 'one' })).activeGroup, '__all_on__')
  await rpc('create-group', { id: 'test', revision: cfg.revision, skills: [{ name: 'example' }] })
  await rpc('set-session-group', { sessionId: 'one', groupId: 'test' })
  await tools.skillmg_delete_group({ id: 'test' })
  assert.deepEqual(await tools.skillmg_get_session(), session)
  assert.equal((await rpc('get-config')).perSessionGroups, undefined)
})

test('两个管理实例同时写入不丢组，过期草稿返回 409；无操作时不改文件', async t => {
  const { create, m, post, config, dshHome } = await fixture(t)
  const other = create()
  await Promise.all([m.ready(), other.ready()])
  const { revision } = await m.call('get-config')
  await Promise.all([m.call('create-group', { id: 'a' }), other.call('create-group', { id: 'b' })])
  assert.deepEqual((await m.call('list-groups')).map(g => g.id).sort(), ['a','b'])
  assert.equal((await post({ method: 'update-group', payload: { revision, id: 'b', name: 'old' } })).status, 409)
  const before = await readFile(config)
  await m.call('set-default-group', { groupId: '' })
  assert.deepEqual(await readFile(config), before)
  assert.deepEqual(await readdir(dshHome), ['skill-mgmt.json'])
})

test('损坏配置阻止覆盖，可修复后重读；拦截非法会话和分组 ID', async t => {
  const { config, post, rpc } = await fixture(t)
  await writeFile(config, '{broken')
  assert.equal((await post({ method: 'create-group', payload: { id: 'a' } })).status, 409)
  assert.equal(await readFile(config, 'utf8'), '{broken')
  await writeFile(config, '{}')
  assert.equal((await rpc('list-groups')).length, 0)
  for (const id of ['__proto__','constructor','__all_on__','__all_off__','']) {
    assert.equal((await post({ method: 'create-group', payload: { id } })).status, 400)
    assert.equal((await post({ method: 'set-session-group', payload: { sessionId: id, groupId: '__all_off__' } })).status, 400)
  }
  assert.equal((await post('{')).status, 400)
})

test('旧版空覆盖仍跟随默认，接口校验请求类型和实际字节数', async t => {
  const { config, rpc, m } = await fixture(t)
  await writeFile(config, JSON.stringify({ perSessionGroups: { one: null, two: '' }, defaultGroup: '__all_off__' }))
  for (const sessionId of ['one', 'two']) {
    const result = await rpc('get-session', { sessionId })
    assert.equal(result.fromOverride, false)
    assert.equal(result.activeGroup, '__all_off__')
  }
  const route = createRoute(m)
  const send = (body, headers = {}) => route.fetch(new Request('http://localhost/api/skillmg', { method: 'POST', headers, body, duplex: 'half' }))
  assert.equal((await send('{}')).status, 415)
  const chunk = new Uint8Array(1024 * 1024)
  const stream = new ReadableStream({ start(c) { for (let n = 0; n < 25; n++) c.enqueue(chunk); c.close() } })
  assert.equal((await send(stream, { 'content-type': 'application/json' })).status, 413)
})

test('提交后若备份清理失败，报告已保存而非写入失败', async t => {
  const { create } = await fixture(t)
  const m = create({ files: async () => ({ reports: [{ name: 'demo', ok: true }], commit: async () => { throw Error('locked') } }) })
  const result = await m.call('upload', { files })
  assert.equal(result.ok, true)
  assert.equal(result.count, 1)
  assert.match(result.reports[1].reason, /已保存.*locked/)
})

test('预览按声明匹配；配置写失败撤回删除，成功后同步清理组', async t => {
  const { create, m, rpc } = await fixture(t)
  const preview = async () => rpc('preview-upload', { files, revision: (await rpc('get-config')).revision })
  assert.deepEqual(await preview(), [{ name: 'example', dirName: 'folder', existing: false }])
  assert.equal((await rpc('upload', { files })).count, 1)
  assert.equal((await preview())[0].existing, true)
  await rpc('create-group', { id: 'test', skills: ['example'] })
  const fail = create({ save: async () => { throw Error('no space') } })
  await assert.rejects(fail.call('delete', { names: ['example'] }), /no space/)
  assert.equal((await m.call('scan'))[0].name, 'example')
  assert.equal((await m.call('list-groups'))[0].skills.length, 1)
  assert.equal((await rpc('delete', { names: ['example'] })).count, 1)
  assert.deepEqual((await rpc('list-groups'))[0].skills, [])
})
