// Local skill inventory and reversible filesystem changes. Only caller-held
// configuration transactions may use changeFiles; never derive paths from names.
import { constants, createWriteStream } from 'node:fs'
import { createHash } from 'node:crypto'
import { lstat, mkdir, mkdtemp, open, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'
import { isAbsolute, join, parse, relative, resolve, sep } from 'node:path'
import { parse as parseYaml } from 'yaml'

const MiB = 1024 * 1024
const GUIDE = 'skill-grouping'
const validName = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const key = s => s.normalize('NFC').toLowerCase()
const pathKey = p => process.platform === 'win32' ? key(p) : p
const ensure = (condition, reason) => { if (!condition) throw new Error(reason) }
const message = e => e.message || String(e)
const fail = (name, reason) => ({ name, ok: false, reason })
async function stat(path) {
  try { return await lstat(path) } catch (e) { if (e.code !== 'ENOENT') throw e }
}

function outside(path, root) {
  const diff = relative(root, path)
  return diff === '..' || diff.startsWith('..' + sep) || isAbsolute(diff)
}

function segment(value, allowHidden = false) {
  ensure(value && value !== '.' && value !== '..' && value.length <= 255 && value === value.trim()
    && (allowHidden || !value.startsWith('.')) && !/[. ]$|[\x00-\x1f\\/:*?"<>|]/.test(value)
    && !/^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]|conin\$|conout\$)(\.|$)/i.test(value), '非法路径或保留文件名')
  return value
}

// Do not follow junctions/symlinks, even through an ancestor of a configured root.
async function checkRoot(root, create = false) {
  ensure(typeof root === 'string' && isAbsolute(root), '技能目录必须是绝对路径')
  root = resolve(root)
  let cursor = parse(root).root
  ensure(cursor !== root, '请使用专用技能目录')
  for (const part of root.slice(cursor.length).split(sep)) {
    cursor = join(cursor, part)
    let info = await stat(cursor)
    if (!info && create) {
      await mkdir(cursor).catch(e => { if (e.code !== 'EEXIST') throw e })
      info = await stat(cursor)
    }
    if (!info) return false
    ensure(info.isDirectory() && !info.isSymbolicLink(), `目录无效或为链接：${cursor}`)
  }
  return true
}

async function readRegular(path, maxBytes, info, destination) {
  info ??= await stat(path)
  ensure(info?.isFile() && info.nlink === 1 && !info.isSymbolicLink(), `文件缺失、链接或非普通文件：${path}`)
  ensure(info.size <= maxBytes, `文件过大：${path}`)
  const fd = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW || 0))
  try {
    const opened = await fd.stat()
    ensure(opened.dev === info.dev && opened.ino === info.ino && opened.size === info.size, '读取期间文件已更改，请重试')
    if (destination) {
      await pipeline(fd.createReadStream({ autoClose: false, end: Math.max(0, info.size - 1) }),
        createWriteStream(destination, { mode: info.mode & 0o777 }))
    } else return await fd.readFile()
  } finally { await fd.close() }
}

function metadata(bytes) {
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  const fm = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text)
  ensure(fm && fm[1].length <= 65536 && !text.includes('\0'), '缺少有效的 YAML 头部或头部过长')
  const data = parseYaml(fm[1], { maxAliasCount: 20, prettyErrors: false, logLevel: 'error' })
  ensure(typeof data?.name === 'string' && validName.test(data.name), '技能名须为小写字母、数字或短横线分隔的组合')
  ensure(typeof data.description === 'string' && data.description.trim(), '缺少有效的 description')
  for (const k of ['modelInvocable', 'userInvocable', 'disableModelInvocation']) {
    ensure(!Object.hasOwn(data, k), `过时字段：${k}`)
  }
  for (const k of ['disable-model-invocation', 'user-invocable']) {
    if (Object.hasOwn(data, k)) ensure(['string', 'number', 'boolean'].includes(typeof data[k]) && /^(true|false|on|off|yes|no|1|0)$/i.test(data[k]), `${k} 必须是布尔值`)
  }
  return { name: data.name, description: data.description.trim().replace(/\s+/g, ' ') }
}

// Only accept the manager's inventory row, never a path supplied by the client.
export async function readSkillPreview(row) {
  ensure(row && !row.invalid && !row.protected && !row.diskDisabled && row.name !== GUIDE && validName.test(row.name), '该技能不可预览')
  const { sourceDir, dirName, flat } = row
  const base = join(sourceDir, segment(dirName))
  ensure(!flat || dirName.endsWith('.md'), '仅可预览 Markdown 文件')
  const file = flat ? base : join(base, 'SKILL.md')
  ensure(row.paths?.[0] === file, '技能路径已更新，请刷新')
  const parent = flat ? sourceDir : base
  ensure(await checkRoot(parent), '技能文件夹缺失')
  const before = await stat(file)
  ensure(before?.isFile() && before.nlink === 1 && before.size <= 8 * MiB, '文件缺失、链接或过大')
  const fd = await open(file, constants.O_RDONLY | (constants.O_NOFOLLOW || 0))
  try {
    const same = s => s?.isFile() && s.dev === before.dev && s.ino === before.ino && s.nlink === 1 && s.size === before.size && s.mtimeMs === before.mtimeMs
    ensure(same(await fd.stat()), '技能文件已变更')
    // Maximum YAML length is measured in UTF-16 code units (up to 3 bytes each).
    const limit = 65536, bytes = Buffer.alloc(Math.min(before.size, 4 * limit + 32))
    for (let offset = 0; offset < bytes.length;) {
      const { bytesRead } = await fd.read(bytes, offset, bytes.length - offset, offset)
      ensure(bytesRead, '技能文件已变更')
      offset += bytesRead
    }
    ensure(await checkRoot(parent) && same(await stat(file)) && same(await fd.stat()), '技能文件已变更')
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes, { stream: before.size > bytes.length })
    const header = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/.exec(text)?.[0]
    ensure(header && metadata(Buffer.from(header)).name === row.name, '技能声明已变更，请刷新')
    const body = Buffer.from(text.slice(header.length))
    const truncated = body.length > limit || bytes.length < before.size
    const markdown = new TextDecoder('utf-8', { fatal: true }).decode(body.subarray(0, limit), { stream: truncated })
    ensure(!markdown.includes('\0'), '无效 Markdown')
    return { markdown, truncated }
  } finally { await fd.close() }
}

async function inspectEntry(sourceDir, imported, entry) {
  const dirName = entry.name
  if (dirName.startsWith('.')) return
  const flat = entry.isFile() && dirName.endsWith('.md')
  if (!flat && !entry.isDirectory() && !entry.isSymbolicLink()) return
  const item = { dirName, sourceDir, flat, imported, invalid: false, diskDisabled: false, description: '', canImport: false, protected: true }
  try {
    const path = join(sourceDir, segment(dirName))
    ensure(!entry.isSymbolicLink(), '链接目录或文件不参与管理')
    let file = path
    if (!flat) {
      file = join(path, 'SKILL.md')
      const [active, legacy] = await Promise.all([stat(file), stat(file + '.disable')])
      if (!active && !legacy) return
      if (!active) { file += '.disable'; item.diskDisabled = true }
      if (legacy) item.problem = active ? '存在同目录旧停用文件，请先核对' : '旧版停用文件，请手动恢复后再操作'
    }
    Object.assign(item, metadata(await readRegular(file, 8 * MiB)))
    item.protected = !!item.problem || item.name === GUIDE || [GUIDE, GUIDE + '.md'].includes(key(dirName))
  } catch (e) {
    // Keep diagnostics out of the valid skill-name namespace and group editor.
    item.name = `[${join(sourceDir, dirName)}]`
    item.invalid = true
    item.problem = message(e)
  }
  return item
}

async function inventory(state) {
  const target = resolve(state.importTarget)
  const roots = new Map()
  for (const dir of [state.importTarget, ...state.sourceDirs]) {
    ensure(typeof dir === 'string' && isAbsolute(dir), '技能目录必须是绝对路径')
    roots.set(pathKey(resolve(dir)), resolve(dir))
  }
  const index = new Map()
  for (const [id, root] of roots) {
    if (!await checkRoot(root)) continue
    const entries = await readdir(root, { withFileTypes: true })
    for (let i = 0; i < entries.length; i += 12) {
      const batch = await Promise.all(entries.slice(i, i + 12).map(e => inspectEntry(root, id === pathKey(target), e)))
      for (const item of batch) {
        if (!item) continue
        const record = index.get(item.name) || { row: { ...item, paths: [] } }
        if (!item.invalid && !item.diskDisabled) {
          record.row.paths.push(item.flat ? join(root, item.dirName) : join(root, item.dirName, 'SKILL.md'))
          // A disabled import can have an active fallback in .agents/skills.
          if (record.row.diskDisabled) {
            record.row.description = item.description
            record.row.diskDisabled = false
          }
        }
        const field = item.imported ? 'existing' : 'source'
        if (!record[field]) record[field] = item
        else if (record[field].sourceDir === root) {
          record.row.protected = true
          record.row.problem = '同一目录中存在多个同名技能，请手动核对'
        }
        record.row.canImport = !!record.source && !record.source.protected && !record.row.protected &&
          (!record.existing || record.existing.flat === record.source.flat)
        index.set(item.name, record)
      }
    }
  }
  return index
}

export async function scanSkills(state) {
  return [...(await inventory(state)).values()].map(r => r.row).sort((a, b) => a.name.localeCompare(b.name))
}

function prepareUploads(files) {
  ensure(Array.isArray(files) && files.length && files.length <= 500, '一次可上传 1–500 个文件')
  const groups = new Map(), seen = new Set(), names = new Set()
  let total = 0
  for (const file of files) {
    ensure(typeof file?.path === 'string', '缺少文件路径')
    const parts = file.path.split(/[\\/]/)
    ensure(parts.length >= 2 && parts.length <= 16, '上传路径应为技能目录下的文件，最多 16 层')
    parts.forEach(part => segment(part))
    const id = key(parts.join('/'))
    ensure(!seen.has(id), `文件路径重复：${file.path}`)
    seen.add(id)
    const [dirName, ...rest] = parts
    ensure(key(dirName) !== GUIDE && !/^skill\.md\.disable$/i.test(rest[0]), '保留路径')
    let bytes
    if (Object.hasOwn(file, 'base64')) {
      const b64 = file.base64
      ensure(typeof b64 === 'string' && b64.length <= Math.ceil(8 * MiB / 3) * 4, '单文件上限 8 MiB')
      bytes = Buffer.from(b64, 'base64')
      ensure(bytes.toString('base64') === b64, '无效的 Base64 文件内容')
    } else {
      ensure(typeof file.content === 'string' && Buffer.byteLength(file.content) <= 8 * MiB, '请提供文件内容，单文件上限 8 MiB')
      bytes = Buffer.from(file.content)
    }
    ensure(bytes.length <= 8 * MiB && (total += bytes.length) <= 16 * MiB, '单文件上限 8 MiB，合计上限 16 MiB')
    const group = groups.get(key(dirName)) || { dirName, files: new Map() }
    ensure(group.dirName === dirName, '目录名称大小写冲突')
    group.files.set(rest.join('/'), bytes)
    groups.set(key(dirName), group)
  }
  for (const group of groups.values()) {
    ensure(group.files.has('SKILL.md'), `${group.dirName} 缺少 SKILL.md`)
    group.name = metadata(group.files.get('SKILL.md')).name
    ensure(!names.has(group.name), `同批上传包含重复技能：${group.name}`)
    names.add(group.name)
  }
  return [...groups.values()]
}

// Use the same YAML parser for the confirmation dialog and the actual write.
export function previewUpload(files, rows) {
  const imported = new Map(rows.filter(row => row.imported).map(row => [row.name, row]))
  return prepareUploads(files).map(({ name, dirName }) => ({
    name, dirName: imported.get(name)?.dirName ?? dirName, existing: imported.has(name),
  }))
}

// Copy bytes, not decoded strings. Existing files are copied first on overwrite
// so a missing resource in an update never deletes a local note or asset.
// Without a destination the same walk validates a deletion before staging it.
async function walkTree(from, to, budget, depth = 0) {
  const info = await stat(from)
  ensure(info && !info.isSymbolicLink(), `目录中包含链接或文件已消失：${from}`)
  ensure(depth <= 64 && --budget.entries >= 0, '目录层级或文件数超出限制')
  if (info.isDirectory()) {
    if (to) await mkdir(to, { recursive: true })
    for (const child of await readdir(from)) {
      segment(child, true)
      await walkTree(join(from, child), to && join(to, child), budget, depth + 1)
    }
  } else {
    ensure(info.isFile() && info.nlink === 1, `目录中包含硬链接或特殊文件：${from}`)
    if (to) {
      await readRegular(from, budget.bytes, info, to)
      budget.bytes -= info.size
    }
  }
}

async function stage(path, existing, source, upload) {
  const budget = { entries: 20000, bytes: 512 * MiB }
  if (existing && !existing.flat) await walkTree(join(existing.sourceDir, existing.dirName), path, budget)
  if (upload) {
    for (const [rel, data] of upload.files) {
      const destination = join(path, rel)
      await mkdir(resolve(destination, '..'), { recursive: true })
      await writeFile(destination, data)
    }
  } else await walkTree(join(source.sourceDir, source.dirName), path, budget)
}

// The library revision alone cannot detect an external edit to a nested asset.
async function fingerprint(root) {
  const hash = createHash('sha256')
  let left = 20000
  async function visit(path, depth) {
    const info = await stat(path)
    ensure(--left >= 0 && depth <= 64 && info && !info.isSymbolicLink(), '撤销目标已变化')
    hash.update(JSON.stringify([relative(root,path),info.ino,info.mode,info.size,info.mtimeMs]))
    if (info.isDirectory()) {
      for (const entry of (await readdir(path)).sort()) await visit(join(path, segment(entry,true)),depth+1)
    } else {
      ensure(info.isFile() && info.nlink === 1, '撤销目标包含链接或特殊文件')
      const fd = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW || 0))
      try { for await (const chunk of fd.createReadStream({autoClose:false})) hash.update(chunk) }
      finally { await fd.close() }
    }
  }
  await visit(root,0)
  return hash.digest('hex')
}

async function reverseBatch(changes) {
  for (const c of changes) {
    ensure(await checkRoot(c.temp), '临时备份已失效')
    ensure(c.installed ? await fingerprint(c.dest) === c.after : !await stat(c.dest), '文件已被修改，未撤销')
    if (c.backup) ensure(await fingerprint(c.backup) === c.before, '备份已变化，未撤销')
  }
  const moves = []
  async function move(a,b) {
    ensure(!await stat(b), '路径已被占用')
    await rename(a,b); moves.push([a,b])
  }
  async function restore() {
    for (const [a,b] of moves.reverse()) {
      ensure(!await stat(a), `恢复路径被占用，保留 ${b}`)
      await rename(b,a)
    }
  }
  try {
    for (const c of changes) {
      if (c.installed) await move(c.dest,join(c.temp,'undo'))
      if (c.backup) await move(c.backup,c.dest)
    }
  } catch (error) { await restore(); throw error }
  return restore
}

function transaction(reports, changes) {
  let settled
  async function finish(undo) {
    const errors = []
    for (const { temp, dest, backup, installed } of changes.slice().reverse()) {
      try {
        if (undo) {
          if (installed) await rename(dest, join(temp, 'discard'))
          if (backup) {
            ensure(!await stat(dest), `目标已被占用，备份保留在 ${backup}`)
            await rename(backup, dest)
          }
        }
        await rm(temp, { recursive: true, force: true })
      } catch (e) { errors.push(e) } // never erase the backup after a failed restore
    }
    if (errors.length) throw new AggregateError(errors, errors.map(message).join('; '))
  }
  return { reports, reverse: () => reverseBatch(changes), commit: () => settled ??= finish(false), rollback: () => settled ??= finish(true) }
}

export async function changeFiles(state, method, args = {}) {
  const reports = [], changes = []
  const tx = transaction(reports, changes)
  let requests
  try {
    ensure(['delete', 'import', 'upload'].includes(method), '不支持的文件操作')
    if (method === 'upload') requests = prepareUploads(args.files)
    else {
      ensure(Array.isArray(args.names) && args.names.length && args.names.length <= 500, '请选择 1–500 个技能')
      requests = [...new Set(args.names)].map(name => ({ name }))
    }
  } catch (e) {
    reports.push(fail(method === 'upload' ? '上传' : '技能', message(e)))
    return tx
  }
  const index = await inventory(state)
  const target = resolve(state.importTarget)
  for (const request of requests) {
    const { name } = request
    let change
    try {
      ensure(typeof name === 'string' && validName.test(name), '无效技能名')
      const { row, existing, source } = index.get(name) || {}
      ensure(name !== GUIDE && !row?.protected, row?.problem || '受保护的技能')
      if (method === 'delete') ensure(existing, '该技能没有导入副本')
      if (method === 'import') ensure(row?.canImport, '未发现可用的外部来源')
      const upload = method === 'upload' ? request : null
      const incoming = upload || source
      const deleting = method === 'delete'
      if (existing && !deleting) {
        ensure(args.overwrite === true, '已存在，请确认是否覆盖')
        ensure(existing.flat === !!incoming.flat, '单文件与目录型技能不可相互覆盖')
      }
      const dirName = segment(existing?.dirName ?? incoming.dirName)
      const dest = join(target, dirName)
      for (const root of state.sourceDirs) ensure(outside(resolve(root), dest), '目标目录包含来源目录')
      if (method === 'import') ensure(outside(target, join(source.sourceDir, source.dirName)), '目标目录嵌套在来源技能中')
      await checkRoot(target, !deleting)
      const before = await stat(dest)
      ensure(existing ? (existing.flat ? before?.isFile() : before?.isDirectory()) : !before, '目标路径被占用、已变更或为链接')
      const temp = await mkdtemp(join(target, '.skillmg-'))
      change = { temp, dest }
      const payload = join(temp, 'payload')
      if (deleting) await walkTree(dest, null, { entries: 20000 })
      else {
        await stage(payload, existing, source, upload)
        const file = incoming.flat ? payload : join(payload, 'SKILL.md')
        ensure(metadata(await readRegular(file, 8 * MiB)).name === name, '技能声明已更改，请刷新')
      }
      if (existing) {
        const current = await stat(dest)
        ensure(before.dev === current?.dev && before.ino === current.ino, '目标已更改，请刷新')
        const marker = existing.flat ? dest : join(dest, 'SKILL.md')
        ensure(metadata(await readRegular(marker, 8 * MiB)).name === name, '技能声明已更改，请刷新')
        const backup = join(temp, 'previous')
        await rename(dest, backup)
        change.backup = backup
      }
      if (!deleting) {
        ensure(!await stat(dest), '目标已被占用')
        await rename(payload, dest)
        change.installed = true
      }
      if (args.reversible === true) {
        if (change.installed) change.after = await fingerprint(dest)
        if (change.backup) change.before = await fingerprint(change.backup)
      }
      changes.push(change)
      reports.push({ name, ok: true })
    } catch (e) {
      let reason = message(e)
      if (change) {
        try { await transaction([], [change]).rollback() }
        catch (restore) { reason += `；恢复失败：${message(restore)}` }
      }
      reports.push(fail(typeof name === 'string' ? name : '技能', reason))
    }
  }
  return tx
}
