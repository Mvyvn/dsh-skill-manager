import test from 'node:test'
import assert from 'node:assert/strict'
import { createUpdater } from '../lib/update.js'
import { createRoute } from '../lib/transport.js'

function fixture() {
  const pkg = { name:'dsh-skill-manager', version:'2.3.0', dsh:{bundle:{patch:'./cordis.patch.yml'}} }
  const f = { sha:'a'.repeat(40), next:{...pkg,version:'2.10.0'}, calls:[], source:'link:local' }
  const host = { listBundles:async()=>[{...pkg,source:f.source,update:f.mode}],
    updateBundle:async(...args)=>{f.installed=args;return {step:'install',result:{application:'applied'}}} }
  f.update = createUpdater(()=>host,async(cmd,...args)=>{
    f.calls.push([cmd,...args])
    if(cmd==='ls-remote') return f.sha+'\trefs/heads/main'
    if(cmd==='rev-parse' && args[0]==='HEAD') return f.sha
    if(cmd==='branch') return 'main'
    if(cmd==='remote') return 'https://github.com/Mvyvn/dsh-skill-manager.git'
    if(cmd==='status' && f.dirty) return ' M lib/client.js'
    if(cmd==='merge-base' && f.diverged) throw Error('diverged')
    return ''
  }, async()=>Response.json(f.next),pkg)
  return f
}

test('不降级、同版不更新、拒绝错误包和非正式版本',async()=>{
  const f=fixture()
  for(const [version,state] of [['2.2.1','ahead'],['2.3.0','latest'],['2.10.0','link'],['3.0.0-beta','offline']]) {
    f.next.version=version;assert.equal((await f.update()).state,state)
  }
  f.next.version='3.0.0'; f.next.name='unrelated';assert.equal((await f.update()).state,'offline')
  assert.ok(f.calls.every(([cmd])=>!['merge','fetch'].includes(cmd)))
})
test('本地更新仅快进已确认提交，保护未保存改动和分叉',async()=>{
  const f=fixture(), target=await f.update()
  f.dirty=true;assert.equal((await f.update()).state,'dirty');await f.update(target)
  f.dirty=false;f.diverged=true;assert.equal((await f.update(target)).state,'failed')
  assert.ok(!f.calls.some(([cmd])=>cmd==='merge'))
  f.diverged=false;assert.equal((await f.update(target)).state,'restart')
  assert.deepEqual(f.calls.find(([cmd])=>cmd==='merge'),['merge','--ff-only','--no-overwrite-ignore','--no-edit',f.sha])
  assert.deepEqual(await f.update(target),{latest:'2.10.0',state:'restart'})
  assert.equal(f.calls.filter(([cmd])=>cmd==='merge').length,1)
  const changed=fixture();changed.next.dependencies={new:'1'};assert.equal((await changed.update()).state,'manual')
})
test('Git 升级只交给宿主，目标变化时必须再次确认',async()=>{
  const f=fixture(); f.mode='git'
  const target=await f.update();f.sha='b'.repeat(40)
  assert.equal((await f.update(target)).state,'stale');assert.equal(f.installed,undefined)
  assert.equal((await f.update(await f.update())).state,'done')
  assert.deepEqual(f.installed,['dsh-skill-manager','2.10.0',{spec:`git+https://github.com/Mvyvn/dsh-skill-manager.git#${f.sha}`}])
})
test('更新路由要求同源和专用请求头',async()=>{
  const route=createRoute({},fixture().update)
  const post=site=>route.fetch(new Request('http://localhost/api/skillmg',{method:'POST',headers:{'content-type':'application/json','sec-fetch-site':site,'x-skill-manager':'update'},body:JSON.stringify({method:'check-update'})}))
  assert.equal((await post('cross-site')).status,403)
  assert.equal((await (await post('same-origin')).json()).result.state,'link')
})
