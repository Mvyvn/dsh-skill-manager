import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { changeFiles, scanSkills } from '../lib/files.js'

const skill = (name, description = '例子') => `---\nname: ${name}\ndescription: ${description}\n---\n# ${name}`
const bytes = Buffer.from([0, 0xff, 0x80, 0x41, 0x01])

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'skillmg-test-'))
  t.after(() => rm(root, { recursive: true, force: true, maxRetries: 3 }))
  const src = join(root, 'source'), dest = join(root, 'target')
  const state = { sourceDirs: [src, dest], importTarget: dest }
  const add = async (base, dir, name, description, marker = 'SKILL.md') => {
    await mkdir(join(base, dir), { recursive: true })
    await writeFile(join(base, dir, marker), skill(name, description))
  }
  return { src, dest, add, state, run: (method, args) => changeFiles(state, method, args) }
}

test('扫描导入目标优先，识别多行 YAML、无效项、旧版停用和同根冲突', async t => {
  const { src, dest, add, state } = await fixture(t)
  await add(src, 'different', 'managed', '来源')
  await add(dest, 'target-dir', 'managed', '>\n  第一行\n  第二行')
  await add(src, 'legacy', 'legacy', '已停用', 'SKILL.md.disable')
  await add(src, 'invalid', 'broken', '[bad')
  await add(src, 'first', 'duplicate')
  await add(src, 'second', 'duplicate')
  const rows = await scanSkills(state)
  assert.equal(rows.length, 4)
  const row = rows.find(s => s.name === 'managed')
  assert.equal(row.dirName, 'target-dir')
  assert.equal(row.description, '第一行 第二行')
  assert.equal(row.sourceDir, dest)
  assert.deepEqual(row.paths, [join(dest, 'target-dir', 'SKILL.md'), join(src, 'different', 'SKILL.md')])
  assert.ok(row.canImport && row.imported)
  assert.ok(rows.find(s => s.name === 'legacy').diskDisabled)
  assert.ok(rows.find(s => s.name === 'duplicate').protected)
  assert.ok(rows.find(s => s.invalid).problem)
  assert.deepEqual(await readdir(join(src, 'legacy')), ['SKILL.md.disable'])
})

test('旧停用副本不遮蔽真实可用的其他来源', async t => {
  const { src, dest, add, state } = await fixture(t)
  await add(src, 'valid', 'example', '来自其他来源')
  await add(dest, 'old', 'example', '旧版', 'SKILL.md.disable')
  const [row] = await scanSkills(state)
  assert.equal(row.diskDisabled, false)
  assert.equal(row.invalid, false)
  assert.equal(row.description, '来自其他来源')
  assert.deepEqual(row.paths, [join(src, 'valid', 'SKILL.md')])
  assert.ok(row.problem && row.protected)
})

test('按声明名导入、覆盖保留用户资源、回滚和删除，仅作用于副本', async t => {
  const { src, dest, add, run } = await fixture(t)
  await add(src, 'actual', 'demo', '新版本')
  await writeFile(join(src, 'actual', 'image.png'), bytes)
  const initial = await run('import', { names: ['demo'] })
  assert.deepEqual(initial.reports, [{ name: 'demo', ok: true }])
  await initial.commit()
  assert.deepEqual(await readFile(join(dest, 'actual', 'image.png')), bytes)
  await writeFile(join(dest, 'actual', 'notes'), 'local')
  await add(src, 'actual', 'demo', '修订版')
  const overwrite = await run('import', { names: ['demo'], overwrite: true })
  assert.ok(overwrite.reports[0].ok)
  assert.equal(await readFile(join(dest, 'actual', 'notes'), 'utf8'), 'local')
  assert.equal(await readFile(join(dest, 'actual', 'SKILL.md'), 'utf8'), skill('demo', '修订版'))
  await overwrite.rollback()
  await overwrite.rollback()
  assert.equal(await readFile(join(dest, 'actual', 'SKILL.md'), 'utf8'), skill('demo', '新版本'))
  const tx = await run('delete', { names: ['demo'] })
  assert.ok(tx.reports[0].ok)
  await tx.rollback()
  assert.deepEqual(await readdir(dest), ['actual'])
  const del = await run('delete', { names: ['demo'] })
  await del.commit()
  assert.deepEqual(await readdir(dest), [])
  assert.deepEqual(await readFile(join(src, 'actual', 'image.png')), bytes)
})

test('单文件技能不会误删同名目录', async t => {
  const { src, dest, run, state } = await fixture(t)
  await mkdir(src)
  await writeFile(join(src, 'custom.md'), skill('flat'))
  await mkdir(join(dest, 'flat'), { recursive: true })
  await (await run('import', { names: ['flat'] })).commit()
  assert.equal((await scanSkills(state))[0].flat, true)
  assert.equal(await readFile(join(dest, 'custom.md'), 'utf8'), skill('flat'))
  await (await run('delete', { names: ['flat'] })).commit()
  assert.deepEqual(await readdir(dest), ['flat'])
})

test('上传二进制和旧文本格式，批量事务可以一次回滚', async t => {
  const { dest, run } = await fixture(t)
  const files = [
    { path: 'bundle/SKILL.md', content: skill('alpha') },
    { path: 'bundle/assets/icon.png', base64: bytes.toString('base64') },
    { path: 'other/SKILL.md', base64: Buffer.from(skill('beta')).toString('base64') },
  ]
  const tx = await run('upload', { files })
  assert.deepEqual(tx.reports.map(s => s.name), ['alpha', 'beta'])
  assert.deepEqual(await readFile(join(dest, 'bundle', 'assets', 'icon.png')), bytes)
  await tx.rollback()
  assert.deepEqual(await readdir(dest), [])
})

test('路径、异常上传、重复文件、保留名和超限文件在写盘前拒绝', async t => {
  const { dest, run, add } = await fixture(t)
  await add(dest, 'skill-grouping', 'skill-grouping')
  const marker = { path: 'sample/SKILL.md', content: skill('demo') }
  const invalid = ['../x', '/sample/z', 'sample/..\\x', 'sample/x:y', 'sample/COM1.txt', 'sample/.git/cfg', 'sample/x.', 'sample/skill.MD']
  const over = 'x'.repeat(8 * 1024 * 1024)
  for (const files of [
    ...invalid.map(path => [marker, { path, content: 'x' }]),
    [marker, { path: 'sample/file', base64: '!' }],
    [{ ...marker, content: skill('skill-grouping') }],
    [{ ...marker, content: skill('invalid name') }],
    [marker, { path: 'sample/a', content: over + 'x' }],
    [marker, { path: 'sample/a', content: over }, { path: 'sample/b', content: over }],
    Array(501).fill(marker),
  ]) {
    const tx = await run('upload', { files, overwrite: true })
    assert.equal(tx.reports[0].ok, false)
    await tx.commit()
  }
  const tx = await run('delete', { names: ['..', '.', '../source', 'skill-grouping', null] })
  assert.ok(tx.reports.every(r => !r.ok))
  await tx.commit()
  assert.deepEqual(await readdir(dest), ['skill-grouping'])
})

test('非技能目录和非对应声明禁止覆盖，更新失败后原文件完整', async t => {
  const { src, dest, run, add } = await fixture(t)
  await add(src, 'occupied', 'one')
  await add(src, 'data', 'two')
  await add(dest, 'occupied', 'different')
  await mkdir(join(dest, 'data'))
  await writeFile(join(dest, 'data', 'local'), 'keep')
  const tx = await run('import', { names: ['one', 'two'], overwrite: true })
  assert.ok(tx.reports.every(r => !r.ok))
  await tx.commit()
  assert.equal(await readFile(join(dest, 'data', 'local'), 'utf8'), 'keep')
  assert.equal(await readFile(join(dest, 'occupied', 'SKILL.md'), 'utf8'), skill('different'))
})

test('拒绝符号链接和 junction，来源内容不会被递归复制或删除', async t => {
  const { src, dest, run, add } = await fixture(t)
  await add(src, 'linked', 'linked')
  await add(src, 'actual', 'actual')
  await mkdir(dest)
  await symlink(join(src, 'actual'), join(dest, 'junction'), 'junction')
  await symlink(join(src, 'actual'), join(src, 'linked', 'resource'), 'junction')
  await add(dest, 'internal', 'internal')
  await symlink(join(src, 'actual'), join(dest, 'internal', 'resource'), 'junction')
  const tx = await run('import', { names: ['linked'] })
  assert.ok(!tx.reports[0].ok)
  await tx.commit()
  const del = await run('delete', { names: ['junction', 'actual', 'internal'] })
  assert.ok(del.reports.every(r => !r.ok))
  await del.commit()
  assert.deepEqual((await readdir(dest)).sort(), ['internal', 'junction'])
  assert.equal(await readFile(join(src, 'actual', 'SKILL.md'), 'utf8'), skill('actual'))
})
