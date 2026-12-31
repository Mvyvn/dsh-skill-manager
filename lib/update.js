import { execFile } from 'node:child_process'
import { promisify, isDeepStrictEqual } from 'node:util'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { devNull } from 'node:os'

const root = fileURLToPath(new URL('../', import.meta.url))
const local = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const repo = 'https://github.com/Mvyvn/dsh-skill-manager.git'
const exec = promisify(execFile)
async function git(...args) {
  const { stdout } = await exec('git', ['-c',`core.hooksPath=${devNull}`, '-c','credential.interactive=false', ...args], {
    cwd: root, timeout: 25000, windowsHide: true, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  })
  return stdout.trim()
}

function parts(v) {
  if (typeof v !== 'string' || !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(v) || v.length > 50) throw Error('invalid')
  return v.split('.').map(BigInt)
}

export function createUpdater(service, run = git, request = fetch, current = local) {
  let writing = false
  let completed
  async function clean() {
    return await run('rev-parse','--show-prefix') === '' &&
      await run('branch','--show-current') === 'main' &&
      [repo,repo.slice(0,-4)].includes(await run('remote','get-url','origin')) &&
      !await run('status','--porcelain','--untracked-files=normal')
  }
  async function inspect() {
    const sha = (await run('ls-remote',repo,'refs/heads/main')).split(/\s/)[0]
    if (!/^[a-f0-9]{40}$/.test(sha)) throw Error('invalid')
    const res = await request(`https://raw.githubusercontent.com/Mvyvn/dsh-skill-manager/${sha}/package.json`,
      { signal: AbortSignal.timeout(12000), redirect: 'error' })
    if (!res.ok) throw Error('network')
    const next = await res.json()
    if (next.name !== current.name || !next.dsh?.bundle?.patch) throw Error('invalid')
    const a = parts(next.version), b = parts(current.version)
    const diff = a.map((n,i) => n-b[i]).find(Boolean) || 0n
    const info = { current: current.version, latest: next.version, sha }
    if (diff <= 0n) return { ...info, state: diff ? 'ahead' : 'latest' }
    const pkg = (await service()?.listBundles({ names: [current.name] }))?.find(p => p.name === current.name)
    if (!pkg || pkg.version !== current.version) return { ...info, state:'manual' }
    if (pkg.update === 'git') return { ...info, state:'git' }
    if (!pkg.source?.startsWith('link:')) return { ...info, state:'manual' }
    if (!await clean().catch(() => false)) return { ...info, state:'dirty' }
    const keys = ['engines','dependencies','peerDependencies','optionalDependencies','scripts','dsh','exports','main','type']
    if (keys.some(k => !isDeepStrictEqual(next[k],current[k]))) return { ...info, state:'manual' }
    return { ...info, state:'link' }
  }
  return async function update(target) {
    if (completed) return completed
    if (writing) return { state:'busy' }
    if (target) writing = true
    try {
      const info = await inspect()
      if (!target) return info
      if (target.sha !== info.sha || target.latest !== info.latest || target.state !== info.state) return { state:'stale' }
      if (info.state === 'git') {
        const {step,result,restore} = await service().updateBundle(current.name,info.latest,{spec:`git+${repo}#${info.sha}`})
        if (step !== 'install' || !['applied','restart-required'].includes(result.application)) return { state:restore ? 'restore' : 'failed' }
        completed = { latest:info.latest, state:result.application === 'applied' ? 'done' : 'restart' }
        return completed
      }
      if (info.state !== 'link') return info
      await run('fetch','--no-tags','--no-recurse-submodules',repo,info.sha)
      await run('merge-base','--is-ancestor','HEAD',info.sha)
      if (await run('diff','--name-only','HEAD',info.sha,'--','package-lock.json','pnpm-lock.yaml','yarn.lock','cordis.patch.yml','.gitmodules')) {
        // A version bump also rewrites the root entry of npm's lockfile.
        if (await run('diff','--name-only','HEAD',info.sha,'--','pnpm-lock.yaml','yarn.lock','cordis.patch.yml','.gitmodules')) return {...info,state:'manual'}
        const lock = async rev => {
          const data = JSON.parse(await run('show',`${rev}:package-lock.json`))
          delete data.version
          delete data.packages[''].version
          return data
        }
        if (!isDeepStrictEqual(await lock('HEAD'),await lock(info.sha))) return {...info,state:'manual'}
      }
      if (!await clean()) return { state:'dirty' }
      await run('merge','--ff-only','--no-overwrite-ignore','--no-edit',info.sha)
      if (await run('rev-parse','HEAD') !== info.sha) return {state:'failed'}
      completed = {latest:info.latest,state:'restart'}
      return completed
    } catch { return { state:target ? 'failed' : 'offline' } }
    finally { if (target) writing = false }
  }
}
