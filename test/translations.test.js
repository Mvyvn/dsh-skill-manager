import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp, rm, readdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createTranslations} from '../lib/translations.js'
import {createManager} from '../lib/manager.js'
import {createRoute} from '../lib/transport.js'

const row = {name:'demo',description:'Export reports',sourceDir:'private',body:'do not send'}
const result = {title:'报表导出',description:'导出报表。'}
async function setup(t) {
  const home = await mkdtemp(join(tmpdir(),'translation-test-'))
  t.after(()=>rm(home,{recursive:true,force:true,maxRetries:2}))
  const seen = []
  const create = (model = async input => { seen.push(input); return result }) => createTranslations(home,model)
  return {home,seen,create}
}
test('默认简体中文；不请求、不写盘；相同原文跨实例与并发只调用一次',async t=>{
  const {home,create,seen} = await setup(t)
  const a=create(), b=create()
  const first=await a.snapshot([row])
  assert.equal(first.language,'zh-CN'); assert.deepEqual(await readdir(home),[])
  const values = await Promise.all([a,a,b,a].map(store=>store.get(row,'zh-CN')))
  for(const value of values) assert.deepEqual(value,result)
  assert.deepEqual(seen,[{name:'demo',description:row.description,language:'简体中文'}])
  assert.deepEqual((await create().snapshot([row])).items.demo,result)
  assert.deepEqual(await create().get(row,'zh-CN'),result); assert.equal(seen.length,1)
})
test('语言选择记忆；原文变化失效，切回原语言与历史版本复用',async t=>{
  const {create,seen}=await setup(t)
  const store=create(), updated={...row,description:'Export daily reports'}
  await store.get(row,'zh-CN')
  assert.equal((await store.snapshot([row],'ja')).items.demo,undefined)
  assert.equal((await create().snapshot([row])).language,'ja')
  await store.get(row,'ja')
  assert.equal((await store.snapshot([updated],'zh-CN')).items.demo,undefined)
  await store.get(updated,'zh-CN'); await store.get(row,'zh-CN')
  assert.equal(seen.length,3)
  await assert.rejects(store.snapshot([row],'constructor'))
})
test('调用或解析失败不污染缓存，允许重试',async t=>{
  const {create}=await setup(t)
  let n=0
  const service=create(async ()=>{if(!n++) throw Error('offline'); return n===2 ? {title:'bad'} : result})
  await assert.rejects(service.get(row,'en'),/offline/)
  await assert.rejects(service.get(row,'en'),/格式/)
  assert.deepEqual(await service.get(row,'en'),result)
  assert.equal(n,3)
})
test('翻译期间不阻塞会话查询，接口只使用扫描数据，不更改分组修订',async t=>{
  const {create,home}=await setup(t)
  let resume,started
  const wait=new Promise(resolve=>{started=resolve})
  const translations=create(async input=>{assert.equal(input.description,row.description);started();return new Promise(resolve=>{resume=resolve})})
  const m=createManager({dshHome:home,defaultAgentSkills:join(home,'src'),translations,scan:async()=>[row]})
  const route=createRoute(m)
  async function call(method,payload){const res=await route.fetch(new Request('http://localhost/api/skillmg',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({method,payload})}));const data=await res.json();if(data.error)throw Error(data.error);return data.result}
  const {cfg}=await call('get-library')
  assert.equal(cfg.translation.language,'zh-CN')
  const translation=call('translate-skill',{name:'demo',language:'zh-CN',description:'override'})
  await wait
  try {assert.equal((await call('get-session',{sessionId:'test'})).sessionId,'test')} finally {resume(result)}
  assert.deepEqual(await translation,result)
  assert.deepEqual((await call('translation-language',{language:'zh-CN'})).items.demo,result)
  assert.equal((await call('get-config')).revision,cfg.revision)
  await assert.rejects(call('translate-skill',{name:'absent',language:'en'}))
})
