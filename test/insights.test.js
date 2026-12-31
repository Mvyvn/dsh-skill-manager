import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { EventEmitter } from 'node:events'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { link, mkdir, mkdtemp, readFile, readdir, rename, rm, symlink, writeFile } from 'node:fs/promises'
import { createInsights } from '../lib/insights.js'
import { scanSkills } from '../lib/files.js'

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'insight-'))
  t.after(() => rm(root, { force: true, recursive: true, maxRetries: 3 }))
  const ctx = new EventEmitter(), insights = createInsights(ctx, root)
  const emit = (name = 'demo', isError = false) => ctx.emit('tools/result', { name: 'skill', arguments: { name } }, { isError, value: { name, content: 'private' } })
  return { root, emit, ctx, insights, statsFile: join(root, 'skill-mgmt-usage.json'), scan: () => scanSkills({ importTarget: root, sourceDirs: [] }) }
}
const md = '---\r\nname: demo\r\ndescription: 示例\r\n---\r\n'

test('仅计成功的 skill 调用；并发实例不丢计数、不记录原文、不写配置', async t => {
  const { root, insights, emit, ctx, statsFile } = await fixture(t)
  emit('demo', true); emit('../demo')
  ctx.emit('tools/result', { name: 'read' }, { isError: false, value: { name: 'demo' } })
  assert.deepEqual((await insights.stats()).items, {})
  assert.deepEqual(await readdir(root), [])
  const second = createInsights(ctx, root)
  emit(); emit()
  await Promise.all([insights.stats(), second.stats()])
  const data = await createInsights(new EventEmitter(), root).stats()
  assert.equal(data.items.demo.count, 4)
  assert.ok(data.items.demo.lastUsed >= data.since)
  assert.deepEqual(await readdir(root), ['skill-mgmt-usage.json'])
  assert.doesNotMatch(await readFile(statsFile, 'utf8'), /private|content/)
  await writeFile(statsFile, '{broken')
  assert.equal((await insights.stats()).unavailable, true)
  assert.equal(await readFile(statsFile, 'utf8'), '{broken')
})

test('平铺预览按 UTF-8 截断，阻止硬链接、声明错配和路径替换', async t => {
  const { root, scan, insights } = await fixture(t)
  const file = join(root, 'flat.md')
  await writeFile(file, md + '中'.repeat(30000))
  const [row] = await scan()
  assert.deepEqual(await insights.preview(row), { markdown: '中'.repeat(21845), truncated: true })
  await assert.rejects(insights.preview({ ...row, name: 'other' }))
  await assert.rejects(insights.preview({ ...row, paths: ['not-the-scan'] }))
  await link(file, join(root, 'other'))
  await assert.rejects(insights.preview(row))
})

test('目录预览去头并拒绝扫描后被换成链接的目录', async t => {
  const { root, scan, insights } = await fixture(t)
  const dir = join(root, 'folder'), moved = join(root, 'moved')
  await mkdir(dir); await writeFile(join(dir, 'SKILL.md'), md + '# hi')
  const [row] = await scan()
  assert.deepEqual(await insights.preview(row), { markdown: '# hi', truncated: false })
  await rename(dir, moved); await symlink(moved, dir, 'junction')
  await assert.rejects(insights.preview(row), /链接/)
})

test('Desktop 运行时的真实工具分派触发统计', { skip: process.env.DSH_SCOPE_INTEGRATION !== '1' }, async t => {
  const load = createRequire(join(process.env.DSH_INSTALL_DIR, 'package.json'))
  const { Context } = load('@deepseek-ai/cordis')
  const { ToolsService, defineTool } = load('@deepseek-ai/dsh-tools')
  const { root } = await fixture(t)
  const ctx = new Context()
  t.after(() => ctx.fiber.dispose())
  ctx.provide('systemPrompt', { tools() {} })
  await ctx.plugin(ToolsService)
  await ctx.plugin(load('@deepseek-ai/dsh-tool-registry-native'))
  const insights = createInsights(ctx, root)
  ctx.tools.register(defineTool({ name: 'skill', description: 'demo', parameters: { name: { type: 'string', required: true } },
    output: { schema: { type: 'json' }, render: () => [] }, execute: async ({name}) => ({ name, content: 'secret' }) }))
  await ctx.tools.execute({ calls: [{ type: 'tool-call', id: 'a', name: 'skill', arguments: '{"name":"demo"}' }], signal: new AbortController().signal })
  assert.equal((await insights.stats()).items.demo?.count, 1)
})
