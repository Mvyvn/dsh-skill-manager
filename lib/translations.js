import { createHash, randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { constants } from 'node:fs'
import { lstat, mkdir, open, readdir, rename, unlink } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'

const languages = Object.freeze({ 'zh-CN':'简体中文', 'zh-TW':'繁體中文', en:'English', ja:'日本語', ko:'한국어', fr:'Français', de:'Deutsch', es:'Español', pt:'Português', ru:'Русский' })
const supported = id => typeof id === 'string' && Object.hasOwn(languages,id)
const keyOf = ({name,description},language) => createHash('sha256').update(JSON.stringify([language,name,description])).digest('hex')
const eligible = r => r && !r.invalid && !r.diskDisabled && typeof r.description === 'string' && r.description.trim()
function clean(value) {
  const {title,description} = value ?? {}
  if (typeof title !== 'string' || !title.trim() || title.length > 256 || typeof description !== 'string' || !description.trim() || description.length > 16000) throw Error('译文格式异常')
  return {title:title.trim(), description:description.trim()}
}
async function read(path) {
  let fd
  try {
    const file = await lstat(path)
    if (!file.isFile() || file.nlink !== 1 || file.size > 128 * 1024) throw Error('翻译缓存文件无效')
    fd = await open(path,constants.O_RDONLY | (constants.O_NOFOLLOW || 0))
    const check = await fd.stat()
    if (file.ino !== check.ino || file.dev !== check.dev || check.size > 128 * 1024) throw Error('缓存文件已更改')
    return JSON.parse(await fd.readFile('utf8'))
  } catch(e) { if (e.code !== 'ENOENT') throw e }
  finally { await fd?.close() }
}
async function write(path, value) {
  const tmp = `${path}.${randomUUID()}.tmp`
  const fd = await open(tmp,'wx',0o600)
  try {
    try { await fd.writeFile(JSON.stringify(value)); await fd.sync() } finally { await fd.close() }
    await rename(tmp,path)
  } catch(e) { await unlink(tmp).catch(()=>{}); throw e }
}
export function createTranslations(home, translate) {
  const root = join(home,'skill-mgmt-translations'), pref = join(root,'language.json')
  const inFlight = new Map()
  async function directory(create) {
    if (create) await mkdir(root,{recursive:true,mode:0o700})
    const stat = await lstat(root).catch(e=>{ if (e.code !== 'ENOENT') throw e })
    if (stat && (!stat.isDirectory() || stat.isSymbolicLink())) throw Error('翻译缓存目录无效')
    return !!stat
  }
  async function snapshot(rows, requested) {
    if (requested !== undefined && !supported(requested)) throw Error('请选择支持的语言')
    const result = {language:requested ?? 'zh-CN', languages, items:Object.create(null)}
    if (!await directory(!!requested)) return result
    if (requested) await write(pref,requested)
    else {
      const lang = await read(pref).catch(()=>null)
      if (supported(lang)) result.language = lang
    }
    const files = new Set(await readdir(root))
    const matches = rows.filter(eligible).map(r=>[r.name,keyOf(r,result.language)+'.json']).filter(([,file])=>files.has(file))
    for (let i=0;i<matches.length;i+=12) await Promise.all(matches.slice(i,i+12).map(async ([name,file])=>{
      try { result.items[name] = clean(await read(join(root,file))) }
      catch { result.warning = '部分译文缓存不可读' }
    }))
    return result
  }
  async function once(row,language,key) {
    await directory(true)
    const path = join(root,key+'.json'), lock = path+'.lock'
    const cached = async () => {
      try { const entry = await read(path); return entry === undefined ? null : clean(entry) }
      catch { throw Error('缓存损坏，请检查翻译缓存后重试') }
    }
    let fd
    const deadline = Date.now()+105000
    while (!fd) {
      const hit = await cached()
      if (hit) return hit
      try { fd = await open(lock,'wx',0o600) }
      catch(e) {
        if (e.code !== 'EEXIST') throw e
        if (Date.now() >= deadline) throw Error('其他窗口正在翻译或遗留了锁文件，请稍后检查')
        await delay(240)
      }
    }
    try {
      const hit = await cached()
      if (hit) return hit
      const value = clean(await translate({name:row.name, description:row.description, language:languages[language]}))
      await write(path,value)
      return value
    } finally { await fd.close().finally(()=>unlink(lock)) }
  }
  function get(row,language) {
    if (!supported(language) || !eligible(row)) throw Error('找不到可翻译的技能或语言')
    if (row.description.length > 8192) throw Error('技能描述超过 8192 字符')
    const key = keyOf(row,language)
    if (!inFlight.has(key)) {
      if (inFlight.size >= 3) throw Error('翻译任务较多，请稍后重试')
      inFlight.set(key,once(row,language,key).finally(()=>inFlight.delete(key)))
    }
    return inFlight.get(key)
  }
  return {snapshot,get}
}
