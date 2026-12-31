// DSH Skill Manager · 沐云 (Mvyvn) · MIT
import { defineTool } from '@deepseek-ai/dsh-tools'
import { scopeOf, scopeParentOf } from '@deepseek-ai/dsh-scope'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import { createManager } from './manager.js'
import { createInsights } from './insights.js'
import { createTranslations } from './translations.js'
import { translateSkill } from './model.js'
import { createScopeEngine } from './scope-engine.js'
import { createRoute, registerTools } from './transport.js'
import { createUpdater } from './update.js'

export const name = 'dsh-skill-manager'
export const inject = ['connection', 'tools', 'skills', 'workingDirectory']

export function apply(ctx) {
  const home = ctx.get('dshHomePath')
  const dshHome = resolve((typeof home === 'string' && home) || process.env.DSH_HOME || join(homedir(), '.dsh'))
  const defaultAgentSkills = join(homedir(), '.agents', 'skills')
  const insights = createInsights(ctx, dshHome)
  const translations = createTranslations(dshHome, input => translateSkill(ctx,input))
  const manager = createManager({ dshHome, defaultAgentSkills, insights, translations, info: () => engine.info() })
  // Supply the guide from this bundle. Do not install or patch files in user roots.
  const md = readFileSync(new URL('../skills/skill-grouping/SKILL.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
  const guide = { name: 'skill-grouping', source: 'runtime',
    description: md.match(/^description: (.+)$/m)[1], content: md.replace(/^---\n[^]*?\n---\n/, '') }
  ctx.skills.register(guide)
  const engine = createScopeEngine({ ctx, ...manager, scopeOf, scopeParentOf, guide,
    oldGuideDescription: 'DSH Skill Manager 插件使用指南：讲解插件如何扫描来源目录、导入与上传技能、按分组启停技能（SKILL.md 原子改名机制）、设置默认组与全部禁用模式，指导 AI 使用 skillmg_* 工具自主完成技能管理。',
    warn: message => console.warn(`[${name}] ${message}`) })
  engine.start()
  const update = createUpdater(() => ctx.get('pluginManager'))
  ctx.effect(() => ctx.connection.fetch.register(createRoute(manager, update)), 'Skill Manager API')
  registerTools(manager, tool => ctx.tools.register(defineTool(tool)), async agent => {
    const remote = agent?.session && ctx.workingDirectory.host(agent.session)
    const cwd = remote?.cwd ?? (agent?.session && ctx.workingDirectory.get(agent.session))
    const snap = await ctx.skills.snapshot({ scope: agent, cwd, host: remote?.id })
    return { complete: snap.complete, scopeEngine: engine.info(), engine: 'scope',
      disabled: snap.skills.filter(s => s.provider === name && !s.invocation.modelInvocable).map(s => s.name),
      snapshot: snap.skills.map(({ name, source, provider, invocation }) => ({ name, source, provider, ...invocation })) }
  })
}
