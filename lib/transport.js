import { InputError } from './manager.js'

// Exact Connection Fetch routes run behind DSH's authenticated /api handler.
const MAX_BODY = 24 * 1024 * 1024 // includes base64 padding and JSON overhead
async function bodyOf(request) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || '')) throw new InputError('仅接受 JSON 请求', 415)
  if (Number(request.headers.get('content-length')) > MAX_BODY) throw new InputError('请求过大', 413)
  const chunks = []
  let length = 0
  for await (const chunk of request.body || []) {
    length += chunk.byteLength
    if (length > MAX_BODY) throw new InputError('请求过大', 413)
    chunks.push(chunk)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) }
  catch { throw new InputError('请求不是有效 JSON') }
}
export function createRoute(manager, update) {
  const headers = { 'cache-control': 'no-store' }
  return { path: '/api/skillmg', methods: ['POST'], requestBody: 'streaming',
    async fetch(request) {
      try {
        const body = await bodyOf(request)
        if (typeof body?.method !== 'string') throw new InputError('缺少请求方法')
        if (update && ['check-update','apply-update'].includes(body.method)) {
          if (request.headers.get('sec-fetch-site') !== 'same-origin' || request.headers.get('x-skill-manager') !== 'update') throw new InputError('请从本机插件页面操作', 403)
          const result = await update(body.method === 'apply-update' ? body.payload || {} : null)
          return Response.json({ result }, { headers })
        }
        const result = await manager.call(body.method, body.payload)
        return Response.json({ result }, { headers })
      } catch (error) {
        const status = error instanceof InputError ? error.status : 500
        return Response.json({ error: error.message || '操作失败' }, { status, headers })
      }
    } }
}

export function registerTools(manager, register, debug) {
  const field = (description, type = 'string', required = true) => ({ type, description, ...(required ? { required: true } : {}) })
  const id = field('Group ID'), names = field('Exact skill names from skillmg_scan.', 'array')
  const overwrite = field('Update existing files in the import target.', 'boolean')
  const revision = field('Optional conflict check from skillmg_get_config.', 'string', false)
  const sid = exec => exec?.agent?.session?.id ?? exec?.agent?.id
  function add(method, description, parameters, run) {
    register({ name: 'skillmg_' + method.replaceAll('-', '_'), description, parameters,
      output: { schema: { type: 'json' }, render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }] },
      execute: async (args = {}, exec) => run ? run(args, exec) : manager.call(method, args) })
  }
  add('get-config', 'Show local roots, group IDs, default visibility, revision and engine health.', {}, async () => {
    const config = await manager.call('get-config')
    return { ...config, groups: config.groups.map(g => g.id) }
  })
  add('get-session', 'Show this session’s effective group, override and policy count.', {}, async (_, exec) => {
    const { groups, eligible, ...result } = await manager.call('get-session', { sessionId: sid(exec) })
    return result
  })
  add('scan', 'List local skills. disabled reflects this session’s group policy, not physical file state.', {},
    async (_, exec) => (await manager.call('scan', {}, sid(exec))).map(s => ({ ...s, description: (s.description ?? '').slice(0, 200) })))
  add('list-groups', 'List groups and their members, including disabled members.', {})
  add('create-group', 'Create a group, optionally with initial members.', { id, name: field('Display name.'), skills: field('Array of {name, enabled} entries.', 'array', false), revision })
  add('update-group', 'Replace group membership and optionally rename the group.', {
    id, skills: field('Array of {name, enabled} entries.', 'array'), name: field('New display name.', 'string', false), revision })
  add('delete-group', 'Remove a group and clear its overrides. Removing the default enables all managed skills by default.', { id, revision })
  add('set-default-group', 'Choose the default for sessions without overrides.', {
    group_id: field('Group ID, empty for all on, or __all_off__ for all managed skills off.'), revision },
    args => manager.call('set-default-group', { groupId: args.group_id, revision: args.revision }))
  add('set-session-group', 'Override one session in memory on the next step; the choice persists.', {
    session_id: field('Session ID from skillmg_get_session.'), group_id: field('Group ID, __all_off__, __all_on__, or empty to follow the default. Omit for group_ids.', 'string', false),
    group_ids: field('Union of enabled skills from distinct group IDs. Use instead of group_id.', 'array', false) },
    async args => {
      const { groups, eligible, ...result } = await manager.call('set-session-group', { groupId: args.group_id, groupIds: args.group_ids, sessionId: args.session_id })
      return result
    })
  add('import', 'Copy selected local source skills into the DSH skill directory.', { names, overwrite, revision })
  add('upload', 'Install skill files as a batch. Limit 500 files, 8 MiB each and 16 MiB total.', {
    files: field('Array of {path, content} for text or {path, base64} for bytes; include skill-folder/SKILL.md.', 'array'), overwrite, revision })
  add('delete', 'Delete imported copies and remove their names from all groups. Separate source copies remain.', { names, revision },
    async args => (await manager.call('delete', args)).reports)
  add('debug-catalog', 'Inspect live winners and invocation flags for this session.', {}, async (_, exec) => {
    await manager.ready()
    return debug(exec?.agent)
  })
}
