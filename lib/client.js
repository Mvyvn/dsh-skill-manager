// DSH Skill Manager • MIT • 沐云 (Mvyvn). This is the browser artifact, no build step.
window.__ModuleLoader__.load({
  id: 'dsh-skill-manager',
  factory(require) {
    const { createElement: h, Fragment, useState, useRef, useEffect, useId } = require('react')
    const OFF = '__all_off__', ON = '__all_on__', NS = 'skill-manager-ui'
    const MIB = 1024 * 1024
    const copy = {
      title: ['Skill 管理', 'Skill Manager'], library: ['技能库', 'Library'], groups: ['分组管理', 'Groups'],
      refresh: ['刷新', 'Refresh'], loading: ['正在读取技能…', 'Loading skills…'], working: ['正在处理…', 'Working…'],
      retry: ['重试', 'Retry'], cancel: ['取消', 'Cancel'], confirm: ['确认', 'Confirm'], close: ['关闭', 'Close'],
      failed: ['操作失败', 'Action failed'], done: ['已完成', 'Done'], saved: ['已保存', 'Saved'],
      outdated: ['请刷新后核对最新状态。', 'Refresh to check the latest state.'],
      incompatible: ['请重启 DSH，加载新版技能管理服务。', 'Restart DSH to load the updated skill service.'],
      defaults: ['默认分组', 'Default group'], inherit: ['跟随默认', 'Use default'], allOn: ['全部启用', 'Enable all'],
      allOff: ['全部停用', 'Disable all'], picker: ['会话技能组', 'Session skills'], select: ['技能组', 'Skills'],
      scope: ['仅影响跟随默认的会话，下一步生效。', 'Applies next step to sessions using the default.'],
      exemption: ['仅过滤受管技能，管理指南始终可见。', 'Only managed skills are filtered. The guide stays visible.'],
      hidden: ['默认隐藏', 'Hidden by default'], visible: ['默认可用', 'Allowed by default'], locked: ['始终可见', 'Always visible'],
      disk: ['磁盘停用', 'Disabled on disk'], missing: ['未找到', 'Missing'], imported: ['已导入', 'Imported'],
      source: ['仅来源', 'Source only'], ready: ['可导入', 'Importable'], all: ['全部技能', 'All skills'],
      selected: ['已选', 'Selected'], selectAll: ['全选结果', 'Select results'], unselect: ['取消全选', 'Deselect results'],
      reset: ['清空选择', 'Clear selection'], filter: ['筛选技能', 'Filter skills'], find: ['搜索技能名称或描述', 'Search by name or description'],
      none: ['没有匹配的技能', 'No matching skills'], clear: ['清除筛选', 'Clear filters'], empty: ['暂无技能，请上传或检查来源目录。', 'No skills yet. Upload skills or check the source directories.'],
      dirs: ['目录与上传限制', 'Folders & upload limits'], target: ['导入目标', 'Import target'], roots: ['来源目录', 'Source directories'],
      upload: ['上传', 'Upload'], zip: ['上传 ZIP', 'Upload ZIP'], folder: ['上传文件夹', 'Upload folder'],
      limits: ['每批最多 500 个文件、解压后共 16 MiB、单文件 8 MiB。忽略隐藏项和技能目录外的文件。', 'Up to 500 files, 16 MiB total unpacked, 8 MiB each. Hidden items and files outside skills are skipped.'],
      tooBig: ['文件过多或过大，请分批上传（500 个文件、共 16 MiB、单个 8 MiB）。', 'Split this upload: 500 files, 16 MiB total, 8 MiB each.'],
      invalidZip: ['ZIP 损坏、加密或格式不支持，请检查后重试或上传文件夹。', 'Damaged, encrypted or unsupported ZIP. Check the archive or upload a folder.'],
      badPath: ['路径无效或重复', 'Invalid or duplicate path'], noSkill: ['未找到 SKILL.md，或根文件缺少 name。', 'No SKILL.md found, or the root file is missing its name.'],
      files: ['文件', 'Files'], skipped: ['跳过', 'Skipped'], remove: ['删除副本', 'Delete copies'], import: ['导入', 'Import'],
      overwrite: ['覆盖已导入', 'Replace existing'], replaceHint: ['将替换同名技能，原副本中的自定义文件可能丢失。', 'Matching skills will be replaced. Custom files in existing copies may be lost.'],
      keepHint: ['保留已有技能，不覆盖同名副本。', 'Keep existing skills without replacing them.'],
      deleteHint: ['删除导入目录中的整个技能文件夹，并从所有分组移除。若没有其他来源，这可能是唯一副本。', 'Delete entire skill folders from the import target and remove them from all groups. They may be the only copies.'],
      create: ['新建分组', 'New group'], groupName: ['分组名称', 'Group name'], edit: ['编辑', 'Edit'], back: ['返回分组', 'Back to groups'],
      noGroups: ['还没有分组。新建分组后可批量加入技能。', 'Create a group to add skills in bulk.'],
      deleteGroup: ['删除分组', 'Delete group'], deleteGroupHint: ['引用该组的会话将跟随默认，技能文件会保留。', 'Sessions using this group will inherit the default. Skill files are kept.'],
      deleteDefault: ['这是默认分组，删除后默认将全部启用。', 'Deleting the default group will enable all by default.'],
      enabled: ['启用', 'Enabled'], disabled: ['停用', 'Disabled'], included: ['组内', 'Members'], excluded: ['未加入', 'Not in group'],
      add: ['加入', 'Add'], drop: ['移出', 'Remove'], addAll: ['加入结果', 'Add results'], dropAll: ['移出结果', 'Remove results'],
      save: ['保存更改', 'Save changes'], draft: ['未保存', 'Unsaved'], discard: ['放弃更改', 'Discard changes'],
      discardHint: ['将放弃此分组中未保存的修改。', 'Discard unsaved edits to this group?'],
      hint: ['勾选加入分组，可单独停用。保存后，使用该组的会话在下一步更新。', 'Check to join. Members can be disabled individually. Sessions update on the next step after saving.'],
      duplicate: ['分组名称或标识重复，请换个名称。', 'That group name or ID is taken. Try another.'],
      conflict: ['分组已在别处更改。草稿已保留，可另存为新组。', 'Group changed elsewhere. Your draft is preserved; save it as a new group.'],
      saveCopy: ['另存为新组', 'Save as new group'], copy: ['副本', 'Copy'],
      review: ['其他数据有更新，草稿已保留，核对后可再次保存。', 'Other data changed. Review your draft and save again.'],
      degraded: ['分组同步异常', 'Group sync issue'],
      paths: ['文件位置', 'File locations'], collapse: ['收起详情', 'Collapse details'], policy: ['会话策略', 'Session policy'],
      copyPath: ['复制路径', 'Copy path'], copied: ['已复制', 'Copied'], manual: ['请手动复制', 'Copy manually'],
      undoFiles: ['撤销上批文件操作', 'Undo last file batch'], undone: ['已撤销上批文件操作', 'File batch undone'],
      more: ['详情', 'Details'], issue: ['需检查', 'Needs attention'], flat: ['单文件', 'Single file'],
    }
    let t
    const changed = new Set()
    const notify = () => changed.forEach(refresh => refresh())
    const groupName = (groups, id) => !id || id === ON ? t('allOn') : id === OFF ? t('allOff') : groups.find(g => g.id === id)?.name || id
    const isGuide = row => row.name === 'skill-grouping'
    const titleOf = err => err?.message || String(err)
    const enabledCount = rows => rows.filter(r => r.enabled !== false).length

    async function call(method, payload = {}, abort = new AbortController()) {
      const timer = setTimeout(() => abort.abort(), method === 'apply-update' ? 600000 : method === 'get-session' ? 15000 : method === 'translate-skill' ? 135000 : 60000)
      try {
        const res = await fetch('/api/skillmg', { method: 'POST', signal: abort.signal,
          headers: { 'Content-Type': 'application/json', ...(method.endsWith('-update') ? { 'X-Skill-Manager':'update' } : {}) }, body: JSON.stringify({ method, payload }) })
        const data = await res.json().catch(() => null)
        const result = data?.result
        if (!res.ok || data?.error || result == null || (result.ok === false && !result.reports?.length)) {
          throw Object.assign(new Error(data?.error?.message || data?.error || result?.reason || `${t('failed')} · HTTP ${res.status}`), { status: res.status })
        }
        return result
      } finally { clearTimeout(timer) }
    }

    // Parse the central directory before allocating output. Check actual decoded lengths
    // while streaming: the metadata alone cannot enforce an expansion budget.
    function limits(size, total, count) {
      if (size > 8 * MIB || total > 16 * MIB || count > 500) throw new Error(t('tooBig'))
    }
    function verify(valid) { if (!valid) throw new Error(t('invalidZip')) }
    function safePath(raw) {
      const path = raw.replaceAll('\\', '/')
      if (path.split('/').some(p => !p || p === '.' || p === '..' || /[:*?"<>|\x00-\x1f]|[. ]$/.test(p))) {
        throw new Error(`${t('badPath')}: ${raw}`)
      }
      return path
    }
    const junk = /(^|\/)(\.[^/]*|__macosx|thumbs\.db|desktop\.ini)(\/|$)/i
    function crc32(bytes) {
      let crc = -1
      for (const byte of bytes) {
        crc ^= byte
        for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0)
      }
      return (crc ^ -1) >>> 0
    }
    async function inflate(bytes, size) {
      verify(typeof DecompressionStream === 'function')
      const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
      const out = new Uint8Array(size)
      let offset = 0
      try {
        for (;;) {
          const { value, done } = await reader.read()
          if (done) break
          verify(offset + value.length <= size)
          out.set(value, offset); offset += value.length
        }
      } finally { await reader.cancel().catch(() => {}) }
      verify(offset === size)
      return out
    }
    async function zipEntries(file) {
      if (file.size > 18 * MIB) throw new Error(t('tooBig'))
      const buf = await file.arrayBuffer(), view = new DataView(buf), data = new Uint8Array(buf)
      const u16 = at => view.getUint16(at, true), u32 = at => view.getUint32(at, true)
      let end = data.length - 22
      for (; end >= Math.max(0, data.length - 65557); end--) {
        if (u32(end) === 0x06054b50 && end + 22 + u16(end + 20) === data.length) break
      }
      verify(end >= Math.max(0, data.length - 65557) && u32(end + 4) === 0)
      const count = u16(end + 10), start = u32(end + 16), entries = []
      verify(count === u16(end + 8) && count <= 2000 && start + u32(end + 12) === end)
      const decoder = new TextDecoder('utf-8', { fatal: true })
      let p = start, total = 0, packed = 0
      for (let i = 0; i < count; i++) {
        verify(p + 46 <= end && u32(p) === 0x02014b50)
        const flags = u16(p + 8), method = u16(p + 10), crc = u32(p + 16), length = u32(p + 20)
        const size = u32(p + 24), n = u16(p + 28), local = u32(p + 42)
        const next = p + 46 + n + u16(p + 30) + u16(p + 32)
        verify(next <= end && n > 0 && n <= 2048 && (flags & 1) === 0 && [0, 8].includes(method))
        verify((u16(p + 40) & 0xf000) !== 0xa000) // no symlinks
        const name = decoder.decode(data.subarray(p + 46, p + 46 + n))
        p = next
        if (name.endsWith('/')) continue
        const path = safePath(name)
        limits(size, total += size, entries.length + 1)
        verify(local + 30 <= start && u32(local) === 0x04034b50 && u16(local + 8) === method)
        const pos = local + 30 + u16(local + 26) + u16(local + 28)
        verify(pos + length <= start && (packed += length) <= start && (method !== 0 || size === length))
        verify(decoder.decode(data.subarray(local + 30, local + 30 + u16(local + 26))) === name)
        entries.push({ path, size, async read() {
          const bytes = data.subarray(pos, pos + length)
          const out = method === 0 ? bytes : await inflate(bytes, size)
          verify(crc32(out) === crc)
          return out
        } })
      }
      verify(p === end)
      return entries
    }
    function toBase64(bytes) {
      let out = ''
      for (let i = 0; i < bytes.length; i += 0x6000) out += btoa(String.fromCharCode(...bytes.subarray(i, i + 0x6000)))
      return out
    }
    async function prepareUpload(files, zip) {
      if (!zip) limits(0, 0, files.length)
      const entries = zip ? await zipEntries(files[0]) : files.map(file => ({
        path: safePath(file.webkitRelativePath), size: file.size, read: async () => new Uint8Array(await file.arrayBuffer()),
      }))
      const roots = new Map(), names = new Set(), seen = new Set(), output = []
      let total = 0
      for (const entry of entries) {
        limits(entry.size, total += entry.size, entries.length)
        if (junk.test(entry.path) || !/(^|\/)SKILL\.md$/.test(entry.path)) continue
        const prefix = entry.path.slice(0, -8)
        let name = prefix.split('/').at(-2)
        if (!prefix) {
          const text = new TextDecoder('utf-8', { fatal: true }).decode(await entry.read())
          const front = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] || ''
          name = /^name[ \t]*:[ \t]*['"]?([^\s'"#]+)/m.exec(front)?.[1]
          if (!name) throw new Error(t('noSkill'))
        }
        if (safePath(name).includes('/') || names.has(name.toLowerCase())) throw new Error(`${t('badPath')}: ${name}`)
        roots.set(prefix, name); names.add(name.toLowerCase())
      }
      if (!roots.size) throw new Error(t('noSkill'))
      const prefixes = [...roots.keys()].sort((a, b) => b.length - a.length)
      for (const entry of entries) {
        if (junk.test(entry.path)) continue
        const prefix = prefixes.find(p => entry.path.startsWith(p))
        if (prefix == null) continue
        const path = roots.get(prefix) + '/' + entry.path.slice(prefix.length)
        if (seen.has(path.toLowerCase())) throw new Error(`${t('badPath')}: ${path}`)
        seen.add(path.toLowerCase())
        const bytes = await entry.read()
        verify(bytes.length === entry.size)
        output.push({ path, base64: toBase64(bytes) })
      }
      return { files: output, names: [...roots.values()], skipped: entries.length - output.length }
    }

    const css = `
.sm2,.sm2-picker{--fg:var(--dsw-alias-label-primary);--sub:var(--dsw-alias-label-secondary);--edge:var(--dsw-alias-border-l2);--line:var(--dsw-alias-border-l1);--accent:var(--dsw-alias-brand-primary);--layer:var(--dsw-alias-bg-layer-2);--err:var(--dsw-alias-state-error-primary);--ok:var(--dsw-alias-state-success-primary);--tint:color-mix(in srgb,var(--accent) 8%,transparent);font:inherit;font-size:13px;line-height:1.5;color:var(--fg)}
.sm2{container:sm / inline-size;min-width:0;width:100%;display:flex;flex-direction:column;gap:12px;height:100%;min-height:0;overflow:auto;overscroll-behavior:contain;padding:2px 3px 4px;box-sizing:border-box;overflow-wrap:anywhere}
.sm2 *,.sm2-picker *{box-sizing:border-box}
.sm2>:not(.sm-list){flex:none}
.sm2 .sm-flex{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
.sm2 .sm-grow{flex:1;min-width:0}
.sm2 .sm-right{margin-left:auto}
.sm2 .sm-sub,.sm2 summary{font-size:12px;color:var(--sub)}
.sm2 .sm-strong{font-weight:600}
.sm2 :is(input,select,button),.sm2-picker select{font:inherit;color:inherit;min-width:0;max-width:100%;margin:0}
.sm2 :where(button,select,input:not([type=checkbox],[type=file])){background:transparent;border:1px solid var(--edge);min-height:32px;border-radius:9px;padding:5px 10px;line-height:20px}
.sm2 :is(button,select,summary),.sm2 input[type=checkbox],.sm2-picker select{cursor:pointer}
.sm2 button{display:inline-flex;align-items:center;justify-content:center;gap:6px;font-weight:500}
.sm2 button:disabled,.sm2 input:disabled,.sm2 select:disabled{cursor:not-allowed;opacity:.46}
.sm2 input[type=checkbox]{flex:none;width:15px;height:15px;accent-color:var(--accent)}
.sm2 input::placeholder{color:var(--sub)}
.sm2 option,.sm2-picker option{color:var(--fg);background:var(--dsw-alias-bg-overlay)}
.sm2 :is(button,select):enabled:hover,.sm2-picker:hover{background:var(--layer)}
.sm2 :focus-visible,.sm2-picker:focus-within{outline:2px solid var(--accent);outline-offset:1px}
.sm2 .sm-plain{border-color:transparent;color:var(--sub);padding:3px 6px;min-height:28px}
.sm2 .sm-primary,.sm2 .sm-primary:enabled:hover{background:var(--fg);color:var(--dsw-alias-bg-base);border-color:var(--fg);border-radius:20px;padding-inline:15px}
.sm2 .sm-primary:enabled:hover{opacity:.84}
.sm2 .sm-danger{color:var(--err)}
.sm2 .sm-danger:enabled:hover{background:color-mix(in srgb,var(--err) 8%,transparent)}
.sm2 .sm-note{padding:10px 12px;border-radius:10px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--line)}
.sm2 .sm-pill{padding:2px 7px;border-radius:6px;font-size:12px;line-height:18px;background:var(--layer);color:var(--sub);font-weight:400}
.sm2 .sm-ok{color:var(--ok)}
.sm2 .sm-blue{color:var(--accent);background:var(--tint)}
.sm2 .sm-nav{display:flex;align-items:center;gap:18px;border-bottom:1px solid var(--line)}
.sm2 .sm-tab{padding:6px 1px 9px;border:none;border-radius:0;border-bottom:2px solid transparent;color:var(--sub);font-size:14px}
.sm2 .sm-tab[aria-pressed=true]{color:var(--fg);border-color:var(--accent);font-weight:600}
.sm2 .sm-tab:enabled:hover{background:transparent;color:var(--accent)}
.sm2 .sm-search{flex:1 1 145px;position:relative;display:flex;align-items:center;color:var(--sub)}
.sm2 .sm-search svg{position:absolute;left:10px;pointer-events:none}
.sm2 .sm-search input[type=search]{padding-left:32px;width:100%;color:var(--fg)}
.sm2 .sm-list{flex:1 1 auto;overflow:auto;min-height:130px;overscroll-behavior:contain;scrollbar-width:thin;padding:0 3px}
.sm2 .sm-row{display:flex;align-items:center;gap:10px;padding:10px 8px;border-radius:9px;min-width:0}
.sm2 .sm-row+.sm-row{border-top:1px solid var(--line)}
.sm2 .sm-row:hover{background:var(--dsw-alias-bg-layer-1)}
.sm2 .sm-row[data-selected=true]{background:var(--tint)}
.sm2 .sm-item{display:flex;align-items:center;gap:10px;flex:1;min-width:0;cursor:pointer}
.sm2 .sm-desc{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:12px;color:var(--sub);margin-top:2px}
.sm2 .sm-entry+.sm-entry{border-top:1px solid var(--line)}
.sm2 .sm-entry[data-open=true]{background:var(--dsw-alias-bg-layer-1);border-radius:12px;box-shadow:inset 0 0 0 1px var(--edge);margin-block:5px}
.sm2 .sm-detail{padding:0 14px 14px 34px;display:grid;gap:9px;line-height:1.65;user-select:text;grid-template-columns:minmax(0,1fr)}
.sm2 .sm-detail p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}
.sm2 .sm-location{display:flex;gap:8px;align-items:center;background:var(--dsw-alias-bg-base);border:1px solid var(--line);border-radius:8px;padding:6px 8px;color:var(--sub)}
.sm2 .sm-location code{flex:1;min-width:0;font:12px/1.55 ui-monospace,Consolas,monospace;overflow-wrap:anywhere;color:var(--fg);user-select:all}
.sm2 .sm-location button{flex:none;font-size:12px;color:var(--accent)}
.sm2 .sm-entry[data-open=true] button[aria-expanded]{background:var(--tint);color:var(--accent)}
@container sm (max-width:420px){.sm2 .sm-detail{padding:4px 10px 12px}.sm2 .sm-location{flex-wrap:wrap}}
.sm2 .sm-footer{padding:10px 0 2px;border-top:1px solid var(--line)}
.sm2 .sm-empty{text-align:center;padding:24px 4px;color:var(--sub)}
.sm2 .sm-msg{max-height:115px;overflow:auto;align-items:flex-start;user-select:text}
.sm2 .sm-path{font-size:12px;padding-block:5px;white-space:pre-line;color:var(--sub);user-select:text}
.sm2 .sm-dialog{padding:20px;background:var(--dsw-alias-bg-overlay);border-radius:16px;color:var(--fg);border:1px solid var(--edge);width:min(380px,92vw);max-height:80vh;overflow:auto;box-shadow:0 8px 42px color-mix(in srgb,var(--fg) 14%,transparent);margin:auto}
.sm2 .sm-dialog::backdrop{background:color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent)}
.sm2 .sm-dialog h3{font-size:16px;margin:0 0 10px}
.sm2 .sm-dialog p{font-size:13px;color:var(--sub);margin:8px 0 14px}
.sm2 .sm-names{max-height:24vh;overflow:auto;user-select:text;margin:10px 0 18px}
.sm2 .sm-bar{height:3px;background:var(--layer);border-radius:3px;overflow:hidden}
.sm2 .sm-bar:before{content:'';display:block;background:var(--accent);width:45%;height:100%;animation:sm2-pulse 1s ease-in-out infinite alternate}
@keyframes sm2-pulse{to{transform:translateX(123%)}}
@media(prefers-reduced-motion:reduce){.sm2 .sm-bar:before{animation:none;width:100%}}
.sm2-picker{position:relative;display:inline-flex;align-items:center;gap:5px;min-width:0;max-width:clamp(80px,16vw,155px);padding:4px 7px;height:28px;border-radius:15px;color:var(--sub);line-height:20px}
.sm2-picker svg,.sm2 svg{flex:none}
.sm2-picker span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sm2-picker select{position:absolute;inset:0;width:100%;height:100%;opacity:0}
.sm2-picker[data-error=true]{color:var(--err)}
@supports (appearance:base-select) and selector(select::picker(select)){
 .sm2 select,.sm2 select::picker(select),.sm2-picker select,.sm2-picker select::picker(select){appearance:base-select}
 .sm2-picker select{opacity:1;color:transparent;background:transparent;border:0;padding:0;overflow:hidden}
 .sm2-picker select::picker-icon{display:none}
 .sm2 select::picker(select),.sm2-picker select::picker(select){min-width:min(218px,90vw);max-width:min(360px,92vw);max-height:min(390px,60dvh);overflow:auto;scrollbar-width:thin;padding:6px;margin-block:6px;border:1px solid var(--edge);border-radius:14px;box-shadow:0 8px 32px #0002,0 2px 6px #0001;background:var(--dsw-alias-bg-overlay);color:var(--fg);font-size:13px}
 .sm2-picker select::picker(select){width:min(276px,92vw)}
 .sm2-picker optgroup{font-size:12px;font-weight:600;color:var(--sub);padding:5px 4px}
 .sm2-picker optgroup+optgroup{border-top:1px solid var(--line);margin-top:3px;padding-top:8px}
 .sm2 select option,.sm2-picker select option{display:flex;align-items:center;gap:9px;min-height:35px;padding:7px 10px;border-radius:8px;cursor:pointer;white-space:normal;overflow-wrap:anywhere;font-size:13px;font-weight:400;background:transparent;color:var(--fg)}
 .sm2 option::checkmark,.sm2-picker option::checkmark{order:1;margin-left:auto;color:var(--accent)}
 .sm2 select option:checked,.sm2-picker select option:checked{background:var(--tint);color:var(--accent);font-weight:600}
 .sm2 select option:is(:hover,:focus-visible),.sm2-picker select option:is(:hover,:focus-visible){background:var(--layer);outline:1px solid var(--edge);outline-offset:-1px}
}
@container sm (max-width:460px){.sm2 .sm-nav{gap:10px}.sm2 .sm-row{gap:4px;padding-inline:2px}.sm2 .sm-item{gap:6px}.sm2 .sm-flex{gap:5px}.sm2 .sm-tab{font-size:13px}.sm2 .sm-optional{display:none}.sm2 .sm-plain{padding-inline:4px}}
@media(max-width:640px){.sm2-picker{max-width:92px}.sm2-picker span{font-size:12px}}
`

    const iconPaths = {
      search: 'M20 20l-5-5M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0',
      refresh: 'M20 11a8 8 0 1 0-2 6M20 4v7h-7', close: 'M6 6l12 12M18 6L6 18',
      plus: 'M5 12h14M12 5v14', back: 'M20 12H4m7-7-7 7 7 7', down: 'M6 9l6 6 6-6',
      stack: 'M12 3l10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
      folder: 'M3 6a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
      upload: 'M12 15V3m-6 6 6-6 6 6M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4',
    }
    const icon = (name, size = 16) => h('svg', { key: name, width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }, h('path', { d: iconPaths[name] }))
    const flex = (...children) => h('div', { className: 'sm-flex' }, ...children)
    const sub = text => h('span', { className: 'sm-sub' }, text)
    const pill = (text, cls = '') => h('span', { className: 'sm-pill ' + cls }, text)
    const btn = (label, onClick, disabled = false, cls = '', attrs = {}) => h('button', { type: 'button', className: cls, onClick, disabled, ...attrs }, label)
    const iconBtn = (id, label, onClick, disabled, cls = '', attrs) => btn(icon(id), onClick, disabled, 'sm-plain ' + cls, { 'aria-label': label, title: label, ...attrs })
    const opts = list => list.map(([value, label]) => h('option', { key: value, value }, label))
    const groupOptions = groups => groups.map(g => [g.id, g.name])

    function Confirm({ action, cancel }) {
      const ref = useRef(null)
      useEffect(() => {
        const dialog = ref.current
        dialog.showModal()
        return () => dialog.close()
      }, [])
      return h('dialog', { ref, className: 'sm-dialog', 'aria-label': action.title, onCancel: cancel,
        onKeyDown: e => { if (e.key === 'Escape') e.stopPropagation() } },
        h('h3', null, action.title), h('p', null, action.message),
        action.names && h('div', { className: 'sm-names' }, action.names.map(name => h('div', { key: name }, name))),
        flex(btn(t('cancel'), cancel, false, 'sm-right'), btn(action.label || t('confirm'), () => { cancel(); action.run() }, false, action.danger ? 'sm-danger' : 'sm-primary')))
    }

    Object.assign(copy, {
      libPreview: ['预览说明', 'Preview instructions'], libHide: ['关闭预览', 'Close preview'],
      libShort: ['内容较长，仅显示开头部分。', 'Long document; only the beginning is shown.'],
      libBlank: ['暂无正文', 'No instructions'], libOrder: ['排序方式', 'Sort by'],
      libAlphabet: ['按名称', 'Name'], libFreq: ['使用最多', 'Most used'], libRecent: ['最近使用', 'Recently used'],
      libSince: ['统计起始', 'Tracking since'], libUses: ['使用次数', 'Uses'], libLast: ['上次使用', 'Last used'],
      libUndo: ['撤销选择', 'Undo selection'], libUndoGroup: ['撤销批量更改', 'Undo batch edit'],
    })
    const libraryCSS = `
.sm2 .sm-md{background:var(--dsw-alias-bg-base);border:1px solid var(--line);border-radius:10px;padding:12px 15px;max-height:min(42vh,380px);overflow:auto;scrollbar-width:thin;line-height:1.7;user-select:text;overflow-wrap:anywhere}
.sm2 .sm-md>*{margin:0 0 8px}.sm2 .sm-md>:last-child{margin-bottom:0}
.sm2 .sm-md :is(h3,h4,h5){font-weight:600;font-size:14px;line-height:1.45;margin-block:12px 5px}.sm2 .sm-md h3{font-size:16px}.sm2 .sm-md>:first-child{margin-top:0}
.sm2 .sm-md :is(ul,ol){padding-inline-start:21px;list-style:disc}.sm2 .sm-md ol{list-style:decimal}
.sm2 .sm-md blockquote{border-inline-start:3px solid var(--accent);padding-left:10px;color:var(--sub)}
.sm2 .sm-md code,.sm2 .sm-md pre{font:12px/1.65 ui-monospace,Consolas,monospace;background:var(--layer);padding:2px 4px;border-radius:5px;white-space:pre-wrap;overflow-wrap:anywhere}
.sm2 .sm-md pre{padding:10px;border-radius:8px}.sm2 .sm-use{font-size:12px;white-space:nowrap;font-variant-numeric:tabular-nums;color:var(--sub)}
.sm2 .sm-lib-actions{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.sm2 .sm-lib-actions .sm-search{min-width:130px}
@container sm (max-width:420px){.sm2 .sm-lib-actions .sm-search{flex-basis:100%}.sm2 .sm-md{padding:9px}.sm2 .sm-lib-actions select{flex:1}}`

    // Fixed React tags and literal text only. No HTML, URL, embedded media or plugin execution.
    function libraryMarkdown(raw) {
      const out = [], lines = raw.replace(/\r\n?/g, '\n').split('\n')
      let i = 0, tokens = 1600
      function inline(s) {
        const parts = []
        let offset = 0
        for (const match of s.matchAll(/`([^`\n]+)`|\*\*([^*\n]+)\*\*/g)) {
          if (tokens-- <= 0) break
          parts.push(s.slice(offset, match.index), h(match[1] ? 'code' : 'strong', { key: match.index }, match[1] || match[2]))
          offset = match.index + match[0].length
        }
        return [...parts, s.slice(offset)]
      }
      const bullet = /^\s*(?:([-+*])|\d+[.)])\s+(.+)$/
      while (i < lines.length) {
        if (out.length >= 500) { out.push(h('pre', { key: i }, lines.slice(i).join('\n'))); break }
        const key = i, line = lines[i++]
        if (!line.trim()) continue
        const fence = /^\s*(`{3,}|~{3,})/.exec(line), heading = /^(#{1,6})\s+(.+)$/.exec(line), first = bullet.exec(line)
        if (fence) {
          const start = i
          while (i < lines.length && !lines[i].trimStart().startsWith(fence[1])) i++
          out.push(h('pre', { key }, lines.slice(start, i++).join('\n')))
        } else if (heading) out.push(h('h' + Math.min(5, 2 + heading[1].length), { key }, inline(heading[2])))
        else if (first) {
          const items = [h('li', { key }, inline(first[2]))]
          while (i < lines.length && items.length < 100) {
            const next = bullet.exec(lines[i])
            if (!next || !!next[1] !== !!first[1]) break
            items.push(h('li', { key: i++ }, inline(next[2])))
          }
          out.push(h(first[1] ? 'ul' : 'ol', { key }, items))
        } else if (/^>\s?/.test(line)) out.push(h('blockquote', { key }, inline(line.replace(/^>\s?/, ''))))
        else out.push(h('p', { key }, inline(line)))
      }
      return out
    }
    function SkillInstructions({ name }) {
      const [state, update] = useState(null), [attempt, retry] = useState(0)
      useEffect(() => {
        const controller = new AbortController()
        let live = true
        update(null)
        call('preview-skill', { name }, controller).then(({ markdown, truncated }) => {
          if (!live) return
          const text = String(markdown || '')
          update({ nodes: libraryMarkdown(text.slice(0, 65536)), short: truncated || text.length > 65536 })
        }).catch(e => { if (live) update({ error: titleOf(e) || t('failed') }) })
        return () => { live = false; controller.abort() }
      }, [name, attempt])
      if (!state) return h('div', { role: 'status' }, t('loading'))
      if (state.error) return h('div', { role: 'alert', className: 'sm-danger' }, state.error, ' ', btn(t('retry'), () => retry(attempt + 1)))
      return h('article', { className: 'sm-md', tabIndex: 0, 'aria-label': name }, state.nodes.length ? state.nodes : sub(t('libBlank')), state.short && sub(t('libShort')))
    }
    function Location({ path }) {
      const [status, setStatus] = useState('')
      useEffect(() => {
        if (!status) return
        const timer = setTimeout(() => setStatus(''), 2200)
        return () => clearTimeout(timer)
      }, [status])
      async function copyLocation() {
        try { await navigator.clipboard.writeText(path); setStatus('copied') }
        catch { setStatus('manual') }
      }
      return h('div', { className: 'sm-location' }, icon('folder', 14), h('code', null, path),
        btn(t(status || 'copyPath'), copyLocation, false, 'sm-plain', { 'aria-live': 'polite' }))
    }
    Object.assign(copy, {
      trLang: ['翻译语言', 'Translate to'], trOne: ['翻译此项', 'Translate'], trBatch: ['翻译筛选结果', 'Translate results'],
      trSelected: ['翻译已选', 'Translate selected'], trPartial: ['部分成功', 'Partially translated'], trPause: ['已暂停，请检查默认模型', 'Paused. Check the default model'],
      trUnavailable: ['翻译缓存读取失败，请检查目录权限并刷新。', 'Translation cache unavailable. Check permissions and refresh.'],
      trWarn: ['仅把下列技能的名称与描述发送给默认模型，可能产生费用。不发送正文，不修改技能文件。', 'Only the skill names and descriptions below go to the default model. Charges may apply. No skill body is sent or file changed.'],
      trCost: ['仅发送名称和描述给默认模型，可能计费。', 'Names and descriptions only, via the default model. Charges may apply.'],
      trCompare: ['对照原文', 'Compare original'], trOrigin: ['原文', 'Original'], trTarget: ['译文', 'Translation'],
      trFind: ['搜索技能 ID、译名或描述', 'Search ID, translated name or description'], trReady: ['已翻译', 'Translated'], trPending: ['未翻译', 'Untranslated'],
      trStop: ['停止', 'Stop'], trStart: ['开始翻译', 'Start translation'], trStopped: ['已停止，已发请求仍可能计费', 'Stopped. Submitted requests may still incur charges.'],
      trFail: ['失败', 'Failed'], trRetry: ['重试失败项', 'Retry failed'], trNow: ['正在翻译', 'Translating'], trInvalid: ['未收到有效译文', 'Invalid translation response'],
      trSkip: ['仅翻译当前结果中尚未缓存的技能。', 'Only uncached skills in the current results will be translated.'],
    })
    const trCSS = `
.sm2 .tr-tools{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:12px}
.sm2 .tr-tools>label{display:inline-flex;gap:6px;align-items:center;color:var(--sub)}
.sm2 .tr-tools select{color:var(--fg);max-width:145px}
.sm2 .tr-tools .tr-batch{color:var(--accent);background:var(--tint);border-color:transparent;font-weight:600}
.sm2 .tr-original{color:var(--sub);border-inline-start:2px solid var(--edge);padding-inline-start:10px;font-size:12px}
.sm2 .tr-id{font-size:12px;color:var(--sub);user-select:text;font-family:ui-monospace,Consolas,monospace;overflow-wrap:anywhere}
.sm2 .tr-status{font-size:12px;min-width:0;max-height:120px;overflow:auto;scrollbar-width:thin}
.sm2 .tr-status progress{width:100%;height:5px;accent-color:var(--accent);display:block;margin-top:5px}
.sm2 .tr-status summary{cursor:pointer;color:var(--err)}
.sm2 .tr-status .sm-grow{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@container sm (max-width:400px){.sm2 .tr-tools{gap:4px}.sm2 .tr-tools select{max-width:115px}.sm2 .tr-tools .tr-batch{margin-left:0}}
`
    function canTranslate(r) {
      return !r.invalid && !r.diskDisabled && !r.missing && !r.protected && !r.problem && !isGuide(r) && !!r.description
    }
    function validText(v) { return typeof v?.title === 'string' && !!v.title.trim() && typeof v.description === 'string' && !!v.description.trim() }
    function SkillRow({ item, selected, onChange, member, setEnabled, busy, stats, tr, compare, translateOne, languageName }) {
      const [open, setOpen] = useState(false), [preview, show] = useState(false)
      const title = tr?.title || item.name, description = item.problem || tr?.description || item.description
      const usageText = stats && `${t('libUses')} ${stats.count || 0}${stats.lastUsed ? ` · ${t('libLast')} ${new Date(stats.lastUsed).toLocaleString()}` : ''}`
      const guide = isGuide(item) && !item.missing
      return h('div', { className: 'sm-entry', 'data-open': open },
        h('div', { className: 'sm-row', 'data-selected': !!selected },
          h('label', { className: 'sm-item' },
            h('input', { type: 'checkbox', checked: !!selected, onChange, disabled: !!(busy || guide || item.protected), 'aria-label': tr ? title + ' · ' + item.name : item.name }),
            h('span', { className: 'sm-grow' },
              h('span', { className: 'sm-flex' }, h('span', { className: 'sm-strong' }, title), tr && h('span', { className: 'tr-id' }, item.name),
                item.missing ? pill(t('missing'), 'sm-danger') : guide ? pill(t('locked')) : item.problem ? pill(t('issue'), 'sm-danger') : item.diskDisabled ? pill(t('disk')) :
                !setEnabled && pill(item.imported ? t('imported') : t('source'), item.imported ? 'sm-ok' : ''),
                !setEnabled && !guide && !item.problem && !item.diskDisabled && !item.disabled && pill(t('visible'), 'sm-blue')),
              !open && h('span', { className: 'sm-desc', title: description }, description),
              !open && tr && compare && h('span', { className: 'sm-desc', title: item.description }, item.description))),
          stats?.count > 0 && h('span', { className: 'sm-use', title: usageText, 'aria-label': usageText }, `×${stats.count}`),
          setEnabled && selected && !guide && !item.missing && h('label', { className: 'sm-flex' },
            h('input', { type: 'checkbox', role: 'switch', checked: member, 'aria-checked': member, disabled: busy,
              'aria-label': `${t('enabled')} ${item.name}`, onChange: setEnabled }), member ? t('enabled') : t('disabled')),
          !item.missing && iconBtn('down', `${t(open ? 'collapse' : 'more')} · ${item.name}`, () => setOpen(!open), false, '', { 'aria-expanded': open, style: { transform: open ? 'rotate(180deg)' : undefined } })),
        open && h('div', { className: 'sm-detail' },
          item.problem && h('p', { className: 'sm-danger' }, item.problem),
          tr && flex(pill(languageName, 'sm-blue'), sub(t('trTarget'))),
          item.description && h('p', null, tr?.description || item.description),
          tr && (compare ? h('div', { className: 'tr-original' }, sub(t('trOrigin')), h('p', null, item.description)) :
            h('details', { className: 'tr-original' }, h('summary', null, t('trOrigin')), h('p', null, item.description))),
          translateOne && !tr && flex(btn(t('trOne') + ' · ' + languageName, translateOne, busy), sub(t('trCost'))),
          usageText && sub(usageText),
          !item.protected && !item.invalid && !item.diskDisabled && !item.problem && flex(btn(t(preview ? 'libHide' : 'libPreview'), () => show(!preview), false, '', { 'aria-expanded': preview })),
          preview && !item.protected && !item.invalid && !item.diskDisabled && !item.problem && h(SkillInstructions, { name: item.name }),
          flex(sub(t('paths')), item.flat && pill(t('flat')), !guide && !item.problem && !item.diskDisabled && (item.disabled || setEnabled) && pill(t(item.disabled ? 'hidden' : 'visible'))),
          (item.paths?.length ? item.paths : [item.sourceDir + (item.sourceDir.includes('\\') ? '\\' : '/') + item.dirName]).map(path => h(Location, { key: path, path }))))
    }

    // One search and selection model for the library and group editor. Bulk actions
    // operate on matching rows only, without resetting unrelated selections.

    function SkillList({ rows, members, change, selection, setSelection, busy, usage, translation, setTranslation, run, ask }) {
      const [order, sortBy] = useState('libAlphabet'), [undo, remember] = useState(null)
      const stat = name => usage?.items && Object.hasOwn(usage.items, name) ? usage.items[name] : null
      const [query, setQuery] = useState(''), [filter, setFilter] = useState('all')
      const list = useRef(null)
      const filters = members ? {
        included: r => members.has(r.name), excluded: r => !members.has(r.name),
        enabled: r => members.get(r.name) === true, disabled: r => members.get(r.name) === false,
      } : {
        imported: r => r.imported, source: r => !r.imported, ready: r => r.canImport && !r.imported,
        hidden: r => r.disabled, issue: r => r.problem || r.diskDisabled, selected: r => selection.has(r.name),
      }

      const [compare, setCompare] = useState(false), [status, update] = useState(null)
      const job = useRef(null)
      const { language = 'zh-CN', languages = { 'zh-CN': '简体中文' }, items: cache = {} } = translation || {}
      const available = !!(translation && setTranslation && run && ask)
      const selectedOnly = !members && selection.size > 0
      const batchLabel = t(selectedOnly ? 'trSelected' : 'trBatch')
      const lookup = r => canTranslate(r) && Object.hasOwn(cache,r.name) && validText(cache[r.name]) ? cache[r.name] : null
      const searchable = r => {
        const tr = lookup(r)
        return [r.name, r.description, tr?.title, tr?.description].join(' ').toLowerCase()
      }
      if (available) {
        filters.trReady = r => !!lookup(r)
        filters.trPending = r => canTranslate(r) && !lookup(r)
      }
      useEffect(() => () => { job.current?.abort(); job.current = null }, [])
      function switchLanguage(language) {
        run(async () => {
          const controller = new AbortController()
          job.current = controller
          try {
            const next = await call('translation-language', { language }, controller)
            if (job.current === controller) { setTranslation(next); update(null) }
          } finally { if (job.current === controller) job.current = null }
        })
      }
      function translate(names, confirm = true) {
        if (!names.length || busy || job.current) return
        const submit = () => run(async () => {
          const controller = new AbortController()
          job.current = controller
          const failures = [], total = names.length
          let translated = cache, success = 0, paused = false, consecutive = 0
          const report = (running, current = '') => {
            if (job.current === controller) update({ running, current, total, success, paused, failures: failures.slice(), stopped: controller.signal.aborted })
          }
          try {
            for (const name of names) {
              if (controller.signal.aborted) break
              report(true, name)
              const request = new AbortController(), stop = () => request.abort()
              controller.signal.addEventListener('abort', stop, { once: true })
              try {
                const text = await call('translate-skill', { name, language }, request)
                if (controller.signal.aborted) break
                if (!validText(text)) throw new Error(t('trInvalid'))
                translated = { ...translated, [name]: text }
                setTranslation({ ...translation, language, items: translated })
                consecutive = 0
                success++
              } catch (error) {
                if (controller.signal.aborted) break
                failures.push({ name, error: titleOf(error) })
                if (++consecutive >= 3 || /配置默认模型|默认模型调用失败/.test(error.message)) { paused = failures.length + success < total; break }
              } finally { controller.signal.removeEventListener('abort', stop) }
            }
          } finally {
            report(false)
            if (job.current === controller) job.current = null
          }
        })
        if (!confirm) return submit()
        ask({ title: `${batchLabel} · ${languages[language] || language} · ${names.length}`, names,
          message: `${t('trSkip')} ${t('trWarn')}`, label: t('trStart'), run: submit })
      }
      const toolbar = targets => available && h(Fragment, null,
        h('div', { className: 'tr-tools' },
          h('label', null, t('trLang'), h('select', { value: language, disabled: busy, onChange: e => switchLanguage(e.target.value) }, opts(Object.entries(languages)))),
          h('label', null, h('input', { type: 'checkbox', checked: compare, onChange: e => setCompare(e.target.checked) }), t('trCompare')),
          btn(`${batchLabel} · ${targets.length}`, () => translate(targets), busy || !targets.length, 'sm-right tr-batch', { title: `${t('trSkip')} ${t('trCost')}` })),
        status && h('div', { className: 'tr-status sm-note' },
          flex(h('span', { role: 'status', className: 'sm-grow', title: status.current }, `${t(status.running ? 'trNow' : status.stopped ? 'trStopped' : status.paused ? 'trPause' : status.failures.length ? status.success ? 'trPartial' : 'trFail' : 'done')} · ${t('trReady')} ${status.success}/${status.total} ${status.current}`),
            status.running ? btn(t('trStop'), () => job.current?.abort(), false, 'sm-danger') : h(Fragment, null,
              status.failures.length > 0 && btn(t('trRetry'), () => translate(status.failures.map(f => f.name)), busy),
              iconBtn('close',t('close'),() => update(null),busy))),
          status.running && h('progress', { max: status.total, value: status.success + status.failures.length, 'aria-label': t('trNow') }),
          status.failures.length > 0 && h('details', null, h('summary', null, `${t('trFail')} · ${status.failures.length} · ${status.failures[0].error}`),
            status.failures.map(f => h('div', { key: f.name }, `${f.name}: ${f.error}`)))) )
      const q = query.trim().toLowerCase()
      const items = rows.filter(r => (!q || searchable(r).includes(q)) && (filter === 'all' || filters[filter]?.(r)))
      if (usage && order !== 'libAlphabet') {
        const field = order === 'libFreq' ? 'count' : 'lastUsed'
        items.sort((a,b) => (stat(b.name)?.[field] || 0) - (stat(a.name)?.[field] || 0))
      }
      const names = items.filter(r => !isGuide(r) && !r.protected && !r.missing).map(r => r.name)
      const selected = members || selection, all = names.length > 0 && names.every(n => selected.has(n))
      useEffect(() => { list.current.scrollTop = 0 }, [query, filter, order])
      function toggle(keys, add, batch = false) {
        const next = members ? new Map(members) : new Set(selection)
        for (const key of keys) {
          if (!add) next.delete(key)
          else if (!members) next.add(key)
          else if (!next.has(key)) next.set(key, batch ? true : rows.find(row => row.name === key)?.original ?? true)
        }
        remember(batch ? { before: selected, after: next, rows } : null)
        if (members) change(next)
        else setSelection(next)
      }
      return h(Fragment, null,
        h('style', null, libraryCSS + trCSS),
        (!translation || translation.warning) && sub(t('trUnavailable')),
        toolbar((selectedOnly ? rows.filter(r => selection.has(r.name)) : items).filter(r => canTranslate(r) && !lookup(r)).map(r => r.name)),
        h('div', { className: 'sm-lib-actions' }, h('label', { className: 'sm-search' }, icon('search'), h('input', { type: 'search', value: query, placeholder: t('trFind'), 'aria-label': t('trFind'), onChange: e => setQuery(e.target.value) })),
          h('select', { value: filter, 'aria-label': t('filter'), onChange: e => setFilter(e.target.value) }, opts(['all', ...Object.keys(filters)].map(key => [key, t(key)]))),
          usage && h('select', { value: order, 'aria-label': t('libOrder'), onChange: e => sortBy(e.target.value) }, opts(['libAlphabet','libFreq','libRecent'].map(key => [key, t(key)])))),
        flex(
          sub(`${items.length} / ${rows.length}`),
          usage?.since > 0 && sub(`${t('libSince')} ${new Date(usage.since).toLocaleDateString()}`),
          btn(t(members ? all ? 'dropAll' : 'addAll' : all ? 'unselect' : 'selectAll'), () => toggle(names, !all, true), busy || !names.length, 'sm-plain sm-right'),
          !members && undo?.after === selected && undo.rows === rows && btn(t(members ? 'libUndoGroup' : 'libUndo'), () => { (change || setSelection)(undo.before); remember(null) }, busy)),
        h('div', { ref: list, className: 'sm-list' },
          !items.length && h('div', { className: 'sm-empty' }, rows.length ? t('none') : t('empty'),
            rows.length > 0 && btn(t('clear'), () => { setQuery(''); setFilter('all') }, false, 'sm-plain')),
          items.map(item => h(SkillRow, { item, key: item.name, busy, tr: lookup(item), compare, languageName: languages[language] || language,
            translateOne: available && canTranslate(item) ? () => translate([item.name],false) : null, stats: usage && !item.invalid ? stat(item.name) || {} : null, selected: selected.has(item.name), member: members?.get(item.name),
            onChange: () => toggle([item.name], !selected.has(item.name)),
            setEnabled: members && (() => change(new Map(members).set(item.name, !members.get(item.name)))) }))))
    }

    function Library({ cfg, rows, busy, run, ask, write, translation, setTranslation }) {
      const [cleared, restore] = useState(null)
      const [selected, select] = useState(new Set()), [overwrite, setOverwrite] = useState(false)
      const zip = useRef(null), folder = useRef(null)
      const picked = rows.filter(r => selected.has(r.name) && !isGuide(r) && !r.protected)
      const deletable = picked.filter(r => r.imported), importable = picked.filter(r => r.canImport && (!r.imported || overwrite))
      const issues = rows.filter(r => r.problem || r.diskDisabled).length
      function operate(remove) {
        const names = (remove ? deletable : importable).map(r => r.name)
        const replace = !remove && overwrite && importable.some(r => r.imported)
        const label = t(remove ? 'remove' : 'import')
        const submit = () => write(remove ? 'delete' : 'import', { names, overwrite: replace }, label, reports => {
          const next = new Set(selected)
          for (const r of reports) if (r.ok) next.delete(r.name)
          select(next); setOverwrite(false)
        })
        if (!remove && !replace) submit()
        else ask({ title: `${label} · ${names.length}`, names, message: t(remove ? 'deleteHint' : 'replaceHint'), danger: true, run: submit })
      }
      function upload(event, archive) {
        const input = event.currentTarget, files = Array.from(input.files || [])
        input.value = ''
        if (!files.length) return
        run(async () => {
          const data = await prepareUpload(files, archive)
          const plan = await call('preview-upload', { files: data.files, revision: cfg.revision })
          const names = plan.map(item => `${item.name} → ${item.dirName} ${item.existing ? `· ${t(overwrite ? 'overwrite' : 'skipped')}` : ''}`)
          ask({ title: `${t('upload')} · ${plan.length}`, names,
            message: `${t('files')} ${data.files.length} · ${t('skipped')} ${data.skipped} · ${t(overwrite ? 'replaceHint' : 'keepHint')}`,
            danger: overwrite, run: () => write('upload', { files: data.files, overwrite }, t('upload'), () => setOverwrite(false)) })
        })
      }
      return h(Fragment, null,
        flex(btn([icon('upload'), t('zip')], () => zip.current.click(), busy), btn([icon('folder'), t('folder')], () => folder.current.click(), busy),
          h('input', { hidden: true, type: 'file', accept: '.zip,application/zip', ref: zip, onChange: e => upload(e, true) }),
          h('input', { hidden: true, type: 'file', multiple: true, ref: node => { if (node) node.setAttribute('webkitdirectory', ''); folder.current = node }, onChange: e => upload(e, false) }),
          h('label', { className: 'sm-flex sm-sub sm-right' }, h('input', { type: 'checkbox', checked: overwrite, disabled: busy, onChange: e => setOverwrite(e.target.checked) }), t('overwrite'))),
        h('details', null, h('summary', null, t('dirs'), ' · ', t('imported'), ' ', rows.filter(r => r.imported).length, issues > 0 ? ` · ${t('issue')} ${issues}` : ''),
          h('div', { className: 'sm-path' }, `${t('target')} · ${cfg.importTarget}\n${t('roots')} · ${cfg.sourceDirs.join(' · ')}\n${t('limits')}`)),
        h(SkillList, { rows, busy, run, ask, translation, setTranslation, usage: cfg.usage?.unavailable ? null : cfg.usage, selection: selected, setSelection: next => { restore(null); select(next) } }),
        h('div', { className: 'sm-flex sm-footer' }, sub(`${t('selected')} ${picked.length}`),
          picked.length > 0 && btn(t('reset'), () => { restore({ rows, selected }); select(new Set()) }, busy, 'sm-plain'),
          cleared?.rows === rows && btn(t('libUndo'), () => { select(cleared.selected); restore(null) }, busy),
          btn(`${t('remove')} · ${deletable.length}`, () => operate(true), busy || !deletable.length, 'sm-right sm-danger'),
          btn(`${t('import')} · ${importable.length}`, () => operate(false), busy || !importable.length, 'sm-primary')))
    }



    Object.assign(copy, {
      gPin: ['置顶', 'Pin'], gUnpin: ['取消置顶', 'Unpin'], gClone: ['复制分组', 'Duplicate group'],
      gUp: ['上移', 'Move up'], gDown: ['下移', 'Move down'], gSort: ['调整顺序', 'Reorder'],
      gHint: ['拖动左侧手柄或聚焦后按 ↑ ↓ 排序。置顶组单独排序。', 'Drag a handle or focus it and press ↑ ↓. Pinned groups sort separately.'],
      gSorted: ['顺序已保存', 'Order saved'], gStyle: ['图标与颜色', 'Icon and color'],
      gUndo: ['撤销', 'Undo'], gRedo: ['重做', 'Redo'], gHistory: ['组员与样式修改', 'Member and style edits'],
      g_stack: ['图层', 'Layers'], g_code: ['代码', 'Code'], g_book: ['书籍', 'Book'], g_pen: ['绘制', 'Pen'], g_chip: ['芯片', 'Chip'], g_star: ['星标', 'Star'],
      g_blue: ['蓝色', 'Blue'], g_teal: ['青绿', 'Teal'], g_violet: ['紫色', 'Violet'], g_amber: ['琥珀', 'Amber'], g_rose: ['玫红', 'Rose'], g_slate: ['灰蓝', 'Slate'],
    })
    const gColors = { blue: '#4285df', teal: '#109b88', violet: '#9866df', amber: '#cf8419', rose: '#dc5682', slate: '#79899f' }
    const gShapes = {
      stack: iconPaths.stack, code: 'M7 6l-6 6 6 6M17 6l6 6-6 6M14 3l-4 18',
      book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
      pen: 'M3 21l2-7L17 2l5 5L10 19zM14 5l5 5M5 14l5 5',
      chip: 'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
      star: 'M12 2l3 6.5 7 1-5 5 1.2 7L12 18l-6.2 3.5 1.2-7-5-5 7-1z',
    }
    Object.assign(iconPaths, {
      gGrip: 'M9 5h.1M15 5h.1M9 12h.1M15 12h.1M9 19h.1M15 19h.1',
      gPin: 'M6 3h12M8 3v7l-4 5h16l-4-5V3M12 15v7',
      gClone: 'M9 9h12v12H9zM15 6V3H3v12h3', gTrash: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
      gUp: 'M6 15l6-6 6 6', gUndo: 'M9 5l-6 6 6 6M3 11h11a7 7 0 0 1 7 7', gRedo: 'M15 5l6 6-6 6m6-6H10a7 7 0 0 0-7 7',
    })
    function groupBadge(g, size = 28) {
      const tint = Object.hasOwn(gColors, g?.color) ? gColors[g.color] : gColors.blue
      const path = Object.hasOwn(gShapes, g?.icon) ? gShapes[g.icon] : gShapes.stack
      const edge = Math.round(size * .59)
      return h('span', { 'aria-hidden': true, style: { display: 'inline-grid', placeItems: 'center', flex: 'none', width: size, height: size,
        borderRadius: Math.round(size * .3), color: `color-mix(in srgb, ${tint} 80%, var(--dsw-alias-label-primary))`, background: `color-mix(in srgb, ${tint} 14%, transparent)` } },
        h('svg', { width: edge, height: edge, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round' }, h('path', { d: path })))
    }
    const groupStyles = `
.sm2 .sm-group{display:grid;grid-template-columns:auto auto minmax(0,1fr) auto;gap:9px;align-items:center;padding:10px 4px;border-radius:10px}
.sm2 .sm-group+.sm-group{border-top:1px solid var(--line)}
.sm2 .sm-group:hover{background:var(--dsw-alias-bg-layer-1)}
.sm2 .sm-group[data-drop=true]{box-shadow:inset 0 0 0 2px var(--accent);background:var(--tint)}
.sm2 .sm-grip{cursor:grab;padding-inline:2px}.sm2 .sm-grip svg{pointer-events:none;stroke-width:3}
.sm2 .sm-grip:active{cursor:grabbing}.sm2 .sm-g-actions{display:flex;align-items:center;gap:2px;flex-wrap:wrap}
.sm2 .sm-g-actions button{padding:4px;min-width:28px}.sm2 .sm-g-actions .sm-g-edit{padding-inline:9px;margin-inline:3px}
.sm2 .sm-g-actions [aria-pressed=true]{color:var(--accent);background:var(--tint)}
.sm2 .sm-g-options{padding:8px 0 0;display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.sm2 .sm-g-options button{padding:2px;min-height:30px;width:30px;border-color:transparent}
.sm2 .sm-g-options button[aria-pressed=true]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.sm2 .sm-g-style summary{display:flex;gap:6px;align-items:center;width:fit-content}
.sm2 .sm-g-style summary::after{content:'⌄'}.sm2 .sm-g-style[open] summary::after{transform:rotate(180deg)}
@container sm (max-width:485px){.sm2 .sm-group{gap:5px}.sm2 .sm-g-actions{grid-column:2/-1;justify-content:flex-end}.sm2 .sm-group .sm-g-actions button{min-width:30px}}
`
    function memberMap(group) { return new Map(group.skills.map(r => [r.name, r.enabled !== false])) }
    function groupCopyName(name, groups) {
      const suffix = ' · ' + t('copy')
      const used = new Set(groups.map(g => g.name))
      for (let i = 1; ; i++) {
        const end = suffix + (i > 1 ? ` ${i}` : '')
        const value = name.slice(0, 60 - end.length).replace(/[\uD800-\uDBFF]$/, '').trimEnd() + end
        if (!used.has(value)) return value
      }
    }
    function Groups({ cfg, rows, busy, write, ask, edit, error }) {
      const eligible = new Set(rows.filter(r => !r.protected && !r.invalid && !r.diskDisabled && !isGuide(r)).map(r => r.name))
      const [name, setName] = useState(''), [target, setTarget] = useState(null)
      const drag = useRef(null), focus = useRef(null), grips = useRef(new Map())
      const groups = cfg.groups, current = cfg.defaultGroup || ''
      useEffect(() => {
        if (!busy && focus.current) { grips.current.get(focus.current)?.focus(); focus.current = null }
      }, [busy])
      function create(source) {
        const raw = source ? groupCopyName(source.name, groups) : name.trim()
        if (!raw || busy) return
        if (groups.some(g => g.name === raw)) return error(t('duplicate'))
        let id = raw.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff-]+/g, '-').replace(/^-+|-+$/g, '')
        if (!id || source || groups.some(g => g.id === id)) id = 'group-' + crypto.randomUUID()
        const entry = { id, name: raw, skills: source?.skills ?? [], icon: source?.icon ?? 'stack', color: source?.color ?? 'blue', pinned: false }
        write('create-group', entry, t('saved'), () => { if (!source) setName(''); edit(entry) })
      }
      function setDefault(groupId) {
        if (groupId === current) return
        ask({ title: `${t('defaults')} · ${groupName(groups, groupId)}`, message: t('scope') + ' ' + t('exemption'),
          run: () => write('set-default-group', { groupId }, t('saved')) })
      }
      function remove(group) {
        ask({ title: `${t('deleteGroup')} · ${group.name}`, danger: true,
          message: (current === group.id ? t('deleteDefault') + ' ' : '') + t('deleteGroupHint'),
          run: () => write('delete-group', { id: group.id }, t('done')) })
      }
      const valid = (a, b) => !!a && !!b && a.id !== b.id && !!a.pinned === !!b.pinned
      function move(a, b) {
        if (busy || !valid(a, b)) return
        const ids = groups.map(g => g.id), to = ids.indexOf(b.id)
        ids.splice(ids.indexOf(a.id), 1); ids.splice(to, 0, a.id)
        focus.current = a.id
        write('reorder-groups', { ids }, `${t('gSorted')} · ${a.name} · ${to + 1}/${ids.length}`)
      }
      function clearDrag() { drag.current = null; setTarget(null) }
      function row(g, i) {
        const prev = groups[i - 1], next = groups[i + 1], pin = g.pinned ? 'gUnpin' : 'gPin'
        const label = key => `${t(key)} · ${g.name}`
        return h('div', { key: g.id, className: 'sm-group', 'data-drop': target === g.id,
          onDragOver: e => {
            if (!drag.current) return
            if (!valid(drag.current, g)) { setTarget(null); return }
            e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setTarget(g.id)
          },
          onDrop: e => { if (drag.current) { e.preventDefault(); move(drag.current, g); clearDrag() } },
        },
        iconBtn('gGrip', `${label('gSort')} · ${t('gHint')}`, () => {}, busy, 'sm-grip', {
          draggable: !busy, 'aria-keyshortcuts': 'ArrowUp ArrowDown',
          ref: node => { if (node) grips.current.set(g.id, node); else grips.current.delete(g.id) },
          onDragStart: e => { drag.current = g; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', g.id) },
          onDragEnd: clearDrag,
          onKeyDown: e => {
            if (!['ArrowUp', 'ArrowDown'].includes(e.key)) return
            e.preventDefault(); e.stopPropagation(); move(g, e.key === 'ArrowUp' ? prev : next)
          },
        }), groupBadge(g, 32),
        h('div', { className: 'sm-grow' }, flex(h('strong', null, g.name), current === g.id && pill(t('defaults'), 'sm-blue')),
          sub(`${t('enabled')} ${enabledCount(g.skills.filter(s => eligible.has(s.name)))} / ${g.skills.length}`)),
        h('div', { className: 'sm-g-actions' },
          iconBtn('gUp', label('gUp'), () => move(g, prev), busy || !valid(g, prev)),
          iconBtn('down', label('gDown'), () => move(g, next), busy || !valid(g, next)),
          iconBtn('gPin', label(pin), () => write('update-group', { id: g.id, pinned: !g.pinned }, t('saved')), busy, '', { 'aria-pressed': !!g.pinned }),
          iconBtn('gClone', label('gClone'), () => create(g), busy),
          btn(t('edit'), () => edit(g), busy, 'sm-g-edit', { 'aria-label': label('edit') }),
          iconBtn('gTrash', label('deleteGroup'), () => remove(g), busy, 'sm-danger')))
      }
      return h(Fragment, null, h('style', null, groupStyles),
        h('div', { className: 'sm-note' }, flex(h('strong', null, t('defaults')),
          h('select', { className: 'sm-right', 'aria-label': t('defaults'), value: current, disabled: busy, onChange: e => setDefault(e.target.value) },
            opts([['', t('allOn')], [OFF, t('allOff')], ...groupOptions(groups)]))), sub(`${t('scope')} ${t('exemption')}`)),
        flex(h('input', { className: 'sm-grow', value: name, 'aria-label': t('groupName'), placeholder: t('groupName'), maxLength: 60, disabled: busy,
          onChange: e => setName(e.target.value), onKeyDown: e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); create() } } }),
          btn([icon('plus'), t('create')], () => create(), busy || !name.trim(), 'sm-primary')),
        groups.length > 1 && sub(t('gHint')),
        h('div', { className: 'sm-list' }, !groups.length && h('div', { className: 'sm-empty' }, t('noGroups')), groups.map(row)))
    }

    function Editor({ data, rows, cfg, busy, change, back, write, translation, setTranslation, ask, run }) {
      const { group, members, name, dirty, past = [], future = [] } = data
      const items = rows.filter(r => !r.invalid && !isGuide(r) && !r.protected)
      const known = new Set(items.map(r => r.name)), original = memberMap(group)
      for (const key of new Set([...original.keys(), ...members.keys()])) {
        if (!known.has(key)) items.push({ name: key, missing: true, original: original.get(key) })
      }
      const frame = { icon: data.icon ?? group.icon ?? 'stack', color: data.color ?? group.color ?? 'blue', members }
      // SkillList supplies immutable Maps. One bulk change is one history entry, including disabled members.
      function applyFrame(next, undo, redo) {
        const modified = name !== group.name || next.icon !== (group.icon ?? 'stack') || next.color !== (group.color ?? 'blue') ||
          next.members.size !== original.size || [...next.members].some(([n, on]) => original.get(n) !== on)
        change({ ...data, ...next, past: undo, future: redo, dirty: modified || !!data.conflict })
      }
      function patch(fields) { applyFrame({ ...frame, ...fields }, [...past.slice(-49), frame], []) }
      function undo() { if (!busy && past.length) applyFrame(past.at(-1), past.slice(0, -1), [...future, frame]) }
      function redo() { if (!busy && future.length) applyFrame(future.at(-1), [...past, frame], future.slice(0, -1)) }
      function save() {
        const skills = Array.from(members, ([name, enabled]) => ({ name, enabled }))
        const result = { id: group.id, name: name.trim(), skills, icon: frame.icon, color: frame.color }
        if (data.conflict) {
          result.id = 'copy-' + crypto.randomUUID()
          result.name = groupCopyName(result.name, cfg.groups)
        }
        write(data.conflict ? 'create-group' : 'update-group', result, t('saved'), () => change({ group: result, name: result.name, members, dirty: false }))
      }
      function choices(key, values) {
        return h('div', { className: 'sm-g-options' }, Object.keys(values).map(value => {
          const label = t('g_' + value), selected = frame[key] === value
          const content = key === 'icon' ? groupBadge({ ...frame, icon: value }, 24) : h('span', { style: { width: 17, height: 17, borderRadius: '50%', background: values[value] } })
          return btn(content, () => { if (!selected) patch({ [key]: value }) }, busy, '', { key: value, title: label, 'aria-label': label, 'aria-pressed': selected })
        }))
      }
      return h(Fragment, null, h('style', null, groupStyles),
        flex(iconBtn('back', t('back'), back, busy), groupBadge(frame), h('input', { className: 'sm-grow', value: name, disabled: busy, maxLength: 60, 'aria-label': t('groupName'),
          onChange: e => change({ ...data, name: e.target.value, dirty: true }) }), sub(`${t('enabled')} ${[...members].filter(([n, on]) => known.has(n) && on).length} / ${members.size}`)),
        h('details', { className: 'sm-g-style' }, h('summary', null, t('gStyle')), flex(choices('icon', gShapes), choices('color', gColors))),
        sub(t(data.conflict ? 'conflict' : 'hint')),
        h(SkillList, { rows: items, members, busy, translation, setTranslation, ask, run, change: next => patch({ members: next }) }),
        h('div', { className: 'sm-flex sm-footer' },
          iconBtn('gUndo', `${t('gUndo')} · ${t('gHistory')}`, undo, busy || !past.length),
          iconBtn('gRedo', `${t('gRedo')} · ${t('gHistory')}`, redo, busy || !future.length),
          dirty && pill(t('draft'), 'sm-blue'),
          btn(t(dirty ? 'discard' : 'back'), back, busy, 'sm-right sm-plain'), btn(t(data.conflict ? 'saveCopy' : 'save'), save, busy || !dirty || !name.trim(), 'sm-primary')))
    }


    // Keep unsaved edits across a close/reopen of the settings shell. A draft retains
    // its original revision so it cannot silently overwrite a concurrent change.
    let draft = null, latestUndo = null
    function UndoFiles({ action, busy, write }) {
      const [now, tick] = useState(Date.now)
      useEffect(() => {
        const id = setInterval(() => { if (Date.now() >= action.expires) clearInterval(id); tick(Date.now()) },1000)
        return () => clearInterval(id)
      }, [action])
      if (now >= action.expires) return null
      return btn(`${t('undoFiles')} · ${Math.ceil((action.expires-now)/1000)}s`, () => write('undo-files',{token:action.token},t('undone')), busy,'sm-plain')
    }
    Object.assign(copy, {
      upCheck:['检查更新','Check for updates'], upInstall:['确认更新','Confirm update'],
      upChecking:['正在检查 GitHub 主分支…','Checking GitHub main…'], upApplying:['正在更新，请稍候…','Updating…'],
      upVersion:['当前版本','Installed'], upView:['查看目标提交','View commit'],
      up_latest:['已是最新版本。','Up to date.'], up_ahead:['本地版本较新，保留当前版本。','Your local version is newer. No downgrade.'],
      up_link:['将快进本地 main 分支，更新后请重启 DSH。','Fast-forward local main, then restart DSH.'],
      up_git:['由 DSH 替换当前插件，影响此配置的所有会话。','DSH will replace this plugin for all sessions in this profile.'],
      up_manual:['请在插件管理页按原安装方式手动升级，先备份本地修改。','Back up local changes and update manually using your original installation method.'],
      up_dirty:['已暂停：请确认仓库来源正确、位于 main 分支且没有未提交的文件。','Check your origin and switch to a clean main branch first.'],
      up_stale:['更新目标已变化，请重新检查。','Target changed. Check again.'], up_busy:['已有更新正在进行。','Update already in progress.'],
      up_offline:['检查失败，请确认 Git 已安装且能访问 GitHub。','Check that Git is installed and GitHub is reachable.'],
      up_failed:['更新未确认完成，请刷新插件管理页核对版本和仓库状态。','Refresh Plugins and verify the installed version and repository state.'],
      up_restore:['更新失败，DSH 已尝试恢复旧版，请核对安装状态。','Update failed. DSH attempted recovery. Verify installation.'],
      up_restart:['已更新，请重启 DSH 加载新版。','Updated. Restart DSH to load the new version.'], up_done:['更新成功，请刷新页面。','Updated. Refresh this page.'],
    })
    Object.assign(copy,{upHide:['收起','Hide'],upInstalled:['已安装','Installed'],upProgress:['更新中…','Updating…'],upRestart:['待重启','Restart required']})
    let updateInfo = {}
    const watchers = new Set()
    function setInfo(next) {
      updateInfo = next
      for (const notify of watchers) notify(next)
    }
    function UpdateButton({ version, disabled }) {
      const dialog = useRef(null)
      const [info, sync] = useState(updateInfo)
      useEffect(()=>{ watchers.add(sync); sync(updateInfo); return ()=>watchers.delete(sync) },[])
      const pending = ['Checking','Applying'].includes(info.state)
      const installed = ['restart','done'].includes(info.state)
      const ready = ['link','git'].includes(info.state)
      async function runUpdate(apply) {
        if (!dialog.current.open) dialog.current.showModal()
        if (['Checking','Applying','restart','done'].includes(updateInfo.state) || (apply && info !== updateInfo)) return
        setInfo({ state:apply ? 'Applying' : 'Checking' })
        try { setInfo(await call(apply ? 'apply-update' : 'check-update', apply ? info : {})) }
        catch { setInfo({state:apply ? 'failed' : 'offline'}) }
      }
      return h(Fragment,null,
        btn(t(info.state==='Applying' ? 'upProgress' : info.state==='restart' ? 'upRestart' : installed ? 'upInstalled' : 'upCheck'),()=>runUpdate(false),disabled,'sm-update'),
        h('style',null,css + `.sm-update{background:transparent;color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l2);border-radius:9px;padding:6px 10px;font-size:13px;cursor:pointer;white-space:nowrap}.sm-update:hover{background:var(--dsw-alias-bg-layer-2)}.sm2 .sm-nav{flex-wrap:wrap}.sm2 .sm-nav .sm-update{margin-left:auto}`),
        h('span',{className:'sm2',style:{display:'contents'}},
          h('dialog',{ref:dialog,className:'sm-dialog','aria-label':t('upCheck')},
            h('h3',null,`Skill Manager · ${t('upCheck')}`),
            h('div',null,installed ? `${t('upInstalled')} ${info.latest}` : `${t('upVersion')} ${info.current || version || '—'}${info.latest ? ' · GitHub '+info.latest : ''}`),
            h('p',{role:'status'},info.state && t(pending ? 'up'+info.state : 'up_'+info.state)),
            info.sha && h('p',null,h('a',{href:`https://github.com/Mvyvn/dsh-skill-manager/commit/${info.sha}`,target:'_blank',rel:'noopener noreferrer',style:{color:'var(--accent)'}},`${t('upView')} · ${info.sha.slice(0,7)}`)),
            flex(btn(t(pending ? 'upHide' : ready ? 'cancel':'close'),()=>dialog.current.close(),false,'sm-right'),
              ready && btn(t('upInstall'),()=>runUpdate(true),disabled,'sm-primary'),
              ['offline','stale','dirty'].includes(info.state) && btn(t('retry'),()=>runUpdate(false),disabled)))) )
    }

    function Page({ initialPage } = {}) {
      const [page, setPage] = useState(draft ? 'groups' : initialPage || 'library')
      const [model, setModel] = useState(null), [editor, setEditor] = useState(draft)
      const [translation, setTranslation] = useState(null)
      const [busy, setBusy] = useState(true), [notice, message] = useState(null), [action, ask] = useState(null)
      const lock = useRef(false), alive = useRef(false)
      const error = text => message({ text, error: true })
      const change = value => {
        if (alive.current) setEditor(value)
        draft = value?.dirty ? value : null
      }
      async function reload(signal) {
        // Configuration revision and inventory must describe the same scan.
        const { cfg, rows } = await call('get-library', {}, signal)
        if (typeof cfg?.revision !== 'string' || !Array.isArray(rows)) throw new Error(t('incompatible'))
        if (!signal?.signal.aborted && alive.current) {
          setModel({ cfg, rows }); setTranslation(cfg.translation)
        }
        return cfg
      }
      useEffect(() => {
        alive.current = true
        const controller = new AbortController()
        let active = true
        reload(controller).catch(e => { if (active) error(titleOf(e)) }).finally(() => { if (active) setBusy(false) })
        return () => { active = false; alive.current = false; controller.abort() }
      }, [])
      async function run(task) {
        if (lock.current) return
        lock.current = true; setBusy(true); message(null)
        try { await task() }
        catch (e) { error(titleOf(e) + ' ' + t('outdated')) }
        finally { lock.current = false; setBusy(false) }
      }
      function write(method, payload, label, success) {
        run(async () => {
          const revision = editor?.revision ?? model.cfg.revision
          let result
          try { result = await call(method, { ...payload, revision, reversible: ['import','upload','delete'].includes(method) }) }
          catch (e) {
            if (e.status !== 409 || !editor?.dirty) throw e
            const cfg = await reload()
            const current = cfg.groups.find(g => g.id === editor.group.id)
            const conflict = !current || current.name !== editor.group.name || JSON.stringify(current.skills) !== JSON.stringify(editor.group.skills)
              || (current.icon ?? 'stack') !== (editor.group.icon ?? 'stack') || (current.color ?? 'blue') !== (editor.group.color ?? 'blue')
            change({ ...editor, conflict, revision: cfg.revision })
            message({ text: t(conflict ? 'conflict' : 'review'), error: true })
            return
          }
          if (result.undo) latestUndo = result.undo
          else if (!result.reports && !Array.isArray(result)) latestUndo = null
          const reports = Array.isArray(result) ? result : result.reports
          const failures = reports?.filter(r => !r.ok) || []
          const text = reports ? `${label} · ${t('done')} ${reports.length - failures.length} / ${reports.length}` : label
          notify()
          message({ text, failures, error: !!failures.length })
          if (alive.current) success?.(reports)
          if (!alive.current) return
          try {
            await reload()
          } catch (e) { message({ text: `${text} · ${titleOf(e)} ${t('outdated')}`, failures, error: true }) }
        })
      }
      function leave(next) {
        const go = () => { change(null); message(null); next() }
        if (editor?.dirty) ask({ title: t('discard'), message: t('discardHint'), danger: true, run: go })
        else go()
      }
      const refresh = () => leave(() => run(async () => { await reload(); notify() }))
      const edit = group => change({ group, name: group.name, members: memberMap(group), dirty: false })
      const props = { ...model, busy, run, ask, write, edit, error, translation, setTranslation }
      return h('div', { className: 'sm2', 'aria-busy': busy }, h('style', null, css),
        h('div', { className: 'sm-nav' }, ...['library', 'groups'].map(id => {
          const count = model && (id === 'library' ? model.rows.length : model.cfg.groups.length)
          return btn(`${t(id)}${count == null ? '' : '  ' + count}`, () => leave(() => setPage(id)), busy, 'sm-tab', { key: id, 'aria-pressed': page === id })
        }), !initialPage && h(UpdateButton,{ version:model?.cfg.version,disabled:busy || !!editor?.dirty }), iconBtn('refresh', t('refresh'), refresh, busy, initialPage ? 'sm-right' : '')),
        busy && h('div', { role: 'progressbar', className: 'sm-bar', 'aria-label': t(model ? 'working' : 'loading') }),
        !model && busy && sub(t('loading')),
        model && !editor && latestUndo && latestUndo.expires > Date.now() && h(UndoFiles, { action:latestUndo, busy, write }),
        model?.cfg.scopeEngine?.degraded && h('div', { role: 'alert', className: 'sm-danger' }, `${t('degraded')} · ${model.cfg.scopeEngine.lastError}`),
        notice && h('div', { role: notice.error ? 'alert' : 'status', className: 'sm-note sm-flex sm-msg' },
          h('div', { className: 'sm-grow ' + (notice.error ? 'sm-danger' : 'sm-ok') }, notice.text,
            notice.failures?.map((r, i) => h('div', { key: i }, `${r.name || r.path}: ${r.reason || t('failed')}`))),
          notice.error && btn(t(model ? 'refresh' : 'retry'), refresh, busy),
          model && iconBtn('close', t('close'), () => message(null), busy)),
        model && (page === 'library' ? h(Library, props) : editor ? h(Editor, { ...props, data: editor, back: () => leave(() => {}),
          change: value => change(value.dirty ? { ...value, revision: value.revision ?? model.cfg.revision } : value) }) : h(Groups, props)),
        action && h(Confirm, { action, cancel: () => ask(null) }))
    }

    Object.assign(copy, {
      pkSearch: ['搜索分组或技能', 'Find a group or skill'], pkPinned: ['置顶', 'Pinned'],
      pkApply: ['应用', 'Apply'], pkChoose: ['可多选', 'Multi-select'], pkGroups: ['组', 'groups'], pkSkills: ['项技能', 'skills'],
      pkHint: ['回车切换选择，Ctrl/⌘ + 回车应用；Esc 取消', 'Enter toggles, Ctrl/⌘ + Enter applies, Esc cancels'],
      pkPending: ['请先应用或取消当前选择', 'Apply or cancel changes first'], pkZero: ['请选分组或全部停用', 'Choose groups or disable all'],
      pkManage: ['管理分组', 'Manage groups'],
      pkOff: ['仅停用受管技能，管理指南仍可用。', 'Managed skills are off. The guide remains available.'],
      pkOn: ['允许使用全部受管技能。', 'Allow all managed skills.'],
      pkEmpty: ['此组没有启用的技能', 'No enabled skills in this group'],
      pkScope: ['仅本会话 · 下一步生效', 'This session · Next step'],
    })
    const pickerCSS = `
.sm-pk,.sm-launch,.sm-pk-admin{--ink:var(--dsw-alias-label-primary);--muted:var(--dsw-alias-label-secondary);--border:var(--dsw-alias-border-l1);--wash:var(--dsw-alias-bg-layer-1);--brand:var(--dsw-alias-brand-primary);--highlight:color-mix(in srgb,var(--brand) 10%,transparent);box-sizing:border-box;color:var(--ink);font-family:inherit;font-size:13px;line-height:1.5;text-align:start;white-space:normal}
.sm-pk,.sm-pk-admin{position:fixed;border:1px solid var(--border);background:var(--dsw-alias-bg-overlay);border-radius:16px;box-shadow:0 10px 40px color-mix(in srgb,var(--ink) 14%,transparent),0 1px 5px color-mix(in srgb,var(--ink) 6%,transparent);overflow:auto;overscroll-behavior:contain}
.sm-pk{inset:auto;margin:0;width:min(344px,calc(100vw - 20px));padding:8px;gap:6px;overflow:hidden;background:color-mix(in srgb,var(--dsw-alias-bg-base) 95%,var(--ink))}
.sm-pk [role=alert]{max-height:48px;overflow:auto;overflow-wrap:anywhere}
.sm-pk:is(:popover-open,[open]){display:flex;flex-direction:column}
.sm-pk *{box-sizing:border-box}
.sm-launch,.sm-pk button,.sm-pk-admin>.sm-pk-head button{appearance:none;border:none;background:none;cursor:pointer;color:var(--muted);padding:5px 8px;font-size:13px;line-height:18px;border-radius:9px;display:inline-flex;gap:6px;align-items:center;min-width:0}
.sm-launch{max-width:clamp(88px,16vw,156px);height:28px;border-radius:20px}
.sm-launch svg,.sm-pk svg{flex:none}
.sm-launch .pk-text,.sm-pk .pk-text{white-space:nowrap;text-overflow:ellipsis;overflow:hidden;min-width:0;flex:1}
.sm-launch:hover,.sm-launch[aria-expanded=true],.sm-pk button:hover,.sm-pk-admin>.sm-pk-head button:hover{background:var(--wash);color:var(--ink)}
.sm-launch:focus-visible,.sm-pk button:focus-visible,.sm-pk-admin>.sm-pk-head button:focus-visible{outline:2px solid var(--brand)}
.sm-pk .pk-search{display:flex;align-items:center;gap:9px;background:var(--wash);border-radius:10px;padding:0 10px;height:36px;flex:none;color:var(--muted);border:1px solid var(--border)}
.sm-pk .pk-search:focus-within{border-color:var(--brand)}
.sm-pk .pk-search input{font:inherit;flex:1;min-width:0;color:var(--ink);outline:none;background:transparent;border:0;padding:0;margin:0}
.sm-pk .pk-list{overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-gutter:stable;scrollbar-color:var(--dsw-alias-border-l2) transparent;min-height:0;flex:1 1 auto;scroll-padding:4px;padding-inline-end:5px}
.sm-pk .pk-section{font-size:11px;font-weight:600;color:var(--muted);padding:7px 10px 4px}
.sm-pk .pk-row{display:flex;align-items:center;gap:9px;padding:8px 10px;min-height:35px;cursor:pointer;border-radius:9px}
.sm-pk .pk-row[data-active=true]{background:var(--wash)}
.sm-pk .pk-row[aria-selected=true]{color:var(--brand);font-weight:600;background:var(--highlight);
  box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--brand) 42%,transparent),inset 0 0 10px color-mix(in srgb,var(--brand) 16%,transparent)}
.sm-pk .pk-row[aria-selected=true][data-active=true]{background:color-mix(in srgb,var(--brand) 20%,transparent)}
.sm-pk .pk-count{flex:none;background:var(--wash);padding:1px 6px;border-radius:6px;color:var(--muted);font-size:12px;font-weight:400;font-variant-numeric:tabular-nums;max-width:40%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sm-pk .pk-preview{height:var(--preview-h,76px);flex:none;overflow:auto;scrollbar-width:thin;background:var(--wash);border-radius:10px;padding:8px 10px;overflow-wrap:anywhere;font-size:12px;color:var(--muted);user-select:text;overscroll-behavior:contain}
@media(max-height:310px){.sm-pk .pk-preview{display:none}}
.sm-pk .pk-preview strong{display:block;font-weight:600;color:var(--ink);margin-bottom:3px}
.sm-pk .pk-bottom,.sm-pk-admin>.sm-pk-head{display:flex;align-items:center;justify-content:space-between;gap:5px}
.sm-pk .pk-bottom{font-size:12px;color:var(--muted);padding-inline-start:8px;border-top:1px solid var(--border);padding-top:5px}
.sm-pk .pk-bottom button{color:var(--brand);flex:none}
.sm-pk .pk-bottom .pk-apply{background:var(--brand);color:var(--dsw-alias-bg-base);padding:6px 13px;font-weight:600}
.sm-pk .pk-bottom button:disabled{opacity:.48;cursor:default}
.sm-pk .pk-picked{padding:0 5px;display:flex;align-items:center;gap:5px;font-size:12px;color:var(--muted);flex:none}
.sm-pk .pk-picked span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;flex:1}
.sm-pk .pk-picked button{font-size:12px;padding:3px 6px;color:var(--brand)}
.sm-pk [role=alert],.sm-launch[data-error=true]{color:var(--dsw-alias-state-error-primary)}
.sm-pk-admin{margin:auto;width:min(780px,96vw);height:min(750px,90dvh);padding:16px}
.sm-pk-admin[open]{display:flex;flex-direction:column;gap:8px}
.sm-pk-admin::backdrop{background:color-mix(in srgb,var(--ink) 20%,transparent)}
@media(max-height:510px){.sm-pk .pk-preview{height:44px}.sm-pk .pk-row{min-height:30px;padding-block:5px}}
`
    function Picker({ sessionId }) {
      const [value, setValue] = useState(null), [busy, setBusy] = useState(false), [error, setError] = useState('')
      const [open, setOpen] = useState(false), [admin, setAdmin] = useState(false)
      const [query, setQuery] = useState(''), [active, setActive] = useState(null)
      const pending = useRef(null), writing = useRef(false), alive = useRef(false)
      const anchor = useRef(null), popup = useRef(null), input = useRef(null), list = useRef(null), dialog = useRef(null)
      const id = useId()
      const native = typeof HTMLElement.prototype.showPopover === 'function'
      const groups = value?.groups || [], fallback = groupName(groups, value?.defaultGroup)
      const eligible = new Set(value?.eligible || [])
      const included = s => s.enabled !== false && (!value?.eligible || eligible.has(s.name))
      const selected = value?.fromOverride ? value.activeGroup || ON : ''
      const [draftIds, setDraftIds] = useState(null)
      const saved = Array.isArray(selected) ? selected : [selected]
      const picked = draftIds ?? saved
      const dirty = picked.length !== saved.length || !picked.every(k => saved.includes(k))
      const chosen = groups.filter(g => picked.includes(g.id))
      const policy = picked.length === 1 && ['', ON, OFF].includes(picked[0])
      const combined = new Set(chosen.flatMap(g => g.skills.filter(included).map(s => s.name)))
      const summary = policy ? (picked[0] ? groupName(groups,picked[0]) : t('inherit')) : `${chosen.length} ${t('pkGroups')} · ${combined.size} ${t('pkSkills')}`
      const current = groups.find(g => g.id === (saved[0] || value?.defaultGroup))
      const full = saved.map(k => k ? groupName(groups,k) : fallback).join(' + ')
      const name = saved.length > 1 ? `${saved.length} ${t('pkGroups')} · ${current?.name || full}` : full
      const label = value ? `${t('picker')}: ${!selected ? t('inherit') + ' · ' : ''}${full}` : t('picker')
      const q = query.trim().toLowerCase()
      const choices = [
        { id: '', name: t('inherit'), hint: fallback, group: groups.find(g => g.id === value?.defaultGroup), section: 'policy' },
        { id: ON, name: t('allOn'), section: 'policy' }, { id: OFF, name: t('allOff'), section: 'policy' },
        ...[true, false].flatMap(pinned => groups.filter(g => !!g.pinned === pinned).map(g => ({
          id: g.id, name: g.name, group: g, section: pinned ? 'pkPinned' : 'select', hint: `${g.skills.filter(included).length}/${g.skills.length}`,
        }))),
      ].filter(row => !q || row.name.toLowerCase().includes(q) || (row.section !== 'policy' &&
        (row.id.toLowerCase().includes(q) || row.group.skills.some(s => included(s) && s.name.toLowerCase().includes(q)))))
      if (q) choices.sort((a,b) => Number(a.section === 'policy') - Number(b.section === 'policy'))
      const index = Math.max(0, choices.findIndex(row => row.id === active)), focused = choices[index]
      const preview = focused?.group?.skills.filter(included).map(s => s.name)
      async function load() {
        if (writing.current || !alive.current) return
        pending.current?.abort()
        const controller = new AbortController()
        pending.current = controller
        try {
          const next = await call('get-session', { sessionId }, controller)
          if (pending.current !== controller || !alive.current) return
          if (next.sessionId !== sessionId || !Array.isArray(next.groups)) throw new Error(t('incompatible'))
          setValue(next); setError('')
        } catch (e) {
          if (pending.current === controller && alive.current) setError(titleOf(e))
        }
      }
      useEffect(() => {
        alive.current = true
        load(); changed.add(load)
        window.addEventListener('focus', load)
        const node = popup.current
        const sync = () => setOpen(native ? node.matches(':popover-open') : node.open)
        node.addEventListener(native ? 'toggle' : 'close', sync)
        return () => {
          alive.current = false; changed.delete(load); window.removeEventListener('focus', load)
          node.removeEventListener(native ? 'toggle' : 'close', sync)
          pending.current?.abort(); pending.current = null
        }
      }, [sessionId])
      function place() {
        if (!popup.current || !anchor.current) return
        const node = popup.current, rect = anchor.current.getBoundingClientRect()
        const viewport = window.visualViewport, w = viewport?.width || window.innerWidth, height = viewport?.height || window.innerHeight
        const x = viewport?.offsetLeft || 0, y = viewport?.offsetTop || 0
        const above = rect.top - y, below = height + y - rect.bottom, up = above >= below
        const room = Math.min(536, Math.max(above, below) - 18)
        node.style.width = `${Math.min(344, w - 20)}px`
        node.style.maxHeight = `${room < 335 ? height - 20 : room}px`
        node.style.setProperty('--preview-h', height < 310 ? '0px' : room < 385 ? '46px' : '76px')
        node.style.left = `${Math.max(x + 10, Math.min(rect.left, w + x - node.offsetWidth - 10))}px`
        node.style.top = `${Math.max(y + 10, Math.min(y + height - node.offsetHeight - 10, up ? rect.top - node.offsetHeight - 8 : rect.bottom + 8))}px`
      }
      function reveal(i) {
        const box = list.current, row = box?.querySelector(`[data-index="${i}"]`)
        if (!row) return
        const r = row.getBoundingClientRect(), b = box.getBoundingClientRect()
        if (r.top < b.top) box.scrollTop += r.top - b.top
        if (r.bottom > b.bottom) box.scrollTop += r.bottom - b.bottom
      }
      useEffect(() => {
        if (!open) return
        const observer = new ResizeObserver(place)
        observer.observe(popup.current); observer.observe(anchor.current)
        const reposition = e => { if (popup.current && !popup.current.contains(e.target)) place() }
        window.addEventListener('scroll', reposition, true); window.addEventListener('resize', place)
        window.visualViewport?.addEventListener('resize', place)
        input.current.focus({ preventScroll: true }); place()
        return () => {
          observer.disconnect(); window.removeEventListener('scroll', reposition, true); window.removeEventListener('resize', place)
          window.visualViewport?.removeEventListener('resize', place)
        }
      }, [open])
      useEffect(() => { if (open) { place(); reveal(index) } }, [open, query, value])
      useEffect(() => { if (admin) dialog.current.showModal() }, [admin])
      function close(restore = true) {
        const node = popup.current
        if (native) node.hidePopover(); else node.close()
        setOpen(false)
        if (restore) anchor.current.focus({ preventScroll: true })
      }
      function toggle() {
        if (!value) return load()
        if (open) return close()
        setDraftIds(null); setQuery(''); setActive(saved[0]); setOpen(true)
        if (native) popup.current.showPopover(); else popup.current.showModal()
        place(); load()
      }
      function select(groupId) {
        if (writing.current) return
        setActive(groupId)
        if (['',ON,OFF].includes(groupId)) setDraftIds([groupId])
        else {
          const ids = chosen.map(g => g.id)
          setDraftIds(ids.includes(groupId) ? ids.filter(k => k !== groupId) : [...ids, groupId])
        }
      }
      async function applySelection() {
        if (writing.current || !picked.length || (!policy && chosen.length !== picked.length)) return
        if (!dirty) return close()
        writing.current = true; pending.current?.abort(); pending.current = null
        setBusy(true); setError('')
        try {
          const next = await call('set-session-group', { sessionId, ...(policy || picked.length === 1 ? {groupId:picked[0]} : {groupIds:picked}) })
          if (next.sessionId !== sessionId || !Array.isArray(next.groups)) throw new Error(t('incompatible'))
          if (alive.current) {
            setValue(next)
            if (native ? popup.current.matches(':popover-open') : popup.current.open) close()
          }
        } catch (e) { if (alive.current) setError(titleOf(e)) }
        finally { writing.current = false; if (alive.current) setBusy(false) }
      }
      function keys(e) {
        e.stopPropagation()
        if (e.nativeEvent.isComposing) return
        if (e.key === 'Escape') { e.preventDefault(); close(); return }
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); applySelection(); return }
        if (e.target !== input.current || !focused) return
        if (e.key === 'Enter') { e.preventDefault(); select(focused.id); return }
        if (!['ArrowUp','ArrowDown','Home','End'].includes(e.key) || (query && ['Home','End'].includes(e.key))) return
        e.preventDefault()
        const i = e.key === 'Home' ? 0 : e.key === 'End' ? choices.length - 1 : (index + choices.length + (e.key === 'ArrowUp' ? -1 : 1)) % choices.length
        setActive(choices[i].id); reveal(i)
      }
      return h(Fragment, null, h('style', null, css + pickerCSS),
        btn([current ? h(Fragment, { key: 'badge' }, groupBadge(current, 18)) : icon('stack', 15), h('span', { key: 'label', className: 'pk-text', role: 'status' }, busy ? t('working') : value ? name : error ? t('retry') : t('select')), icon('down', 12)], e => { e.preventDefault(); toggle() }, !value && !error, 'sm-launch', {
          ref: anchor, title: error || label, 'aria-label': error || label, 'aria-expanded': open, 'aria-controls': id, 'aria-haspopup': 'dialog', 'data-error': !!error,
          popoverTarget: native ? id : undefined,
        }),
        h(native ? 'div' : 'dialog', { id, ref: popup, popover: native ? 'auto' : undefined, className: 'sm-pk', role: 'dialog', 'aria-label': t('picker'), onKeyDown: keys,
          onBlur: e => { if (native && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && e.relatedTarget !== anchor.current) close(false) },
        }, open && h(Fragment, null,
          h('label', { className: 'pk-search' }, icon('search'), h('input', { ref: input, role: 'combobox', autoComplete: 'off', value: query, placeholder: t('pkSearch'),
            'aria-label': t('pkSearch'), 'aria-expanded': true, 'aria-controls': id + '-list', 'aria-activedescendant': focused ? id + '-' + index : undefined,
            onChange: e => { setQuery(e.target.value); setActive(null); list.current.scrollTop = 0 } })),
          error && h('div', { role: 'alert' }, error, btn(t('retry'), load)),
          h('div', { className: 'pk-picked' }, h('span', { role: 'status', title: chosen.map(g => g.name).join(' + ') }, picked.length ? `${t('pkChoose')} · ${summary}` : t('pkZero')),
            btn(t('pkManage'), () => { close(false); setAdmin(true) }, busy || dirty, '', { title: t(dirty ? 'pkPending' : 'pkManage') })),
          h('div', { ref: list, role: 'listbox', className: 'pk-list', id: id + '-list', 'aria-label': t('picker'), 'aria-multiselectable': true, 'aria-busy': busy },
            choices.map((row, i) => h(Fragment, { key: row.id },
              row.section !== choices[i-1]?.section && h('div', { role: 'presentation', className: 'pk-section' }, t(row.section)),
              h('div', { role: 'option', className: 'pk-row', id: id + '-' + i, 'data-index': i, 'data-active': index === i, 'aria-selected': picked.includes(row.id), title: row.name,
                onMouseMove: () => setActive(row.id), onMouseDown: e => e.preventDefault(), onClick: () => select(row.id) },
                row.group && row.id ? groupBadge(row.group, 22) : icon(row.id === ON ? 'plus' : row.id === OFF ? 'close' : 'stack'),
                h('span', { className: 'pk-text' }, row.name), row.hint && h('span', { className: 'pk-count' }, row.hint))))),
          h('div', { key: focused?.id, className: 'pk-preview', tabIndex: 0 }, focused ? h(Fragment, null,
            h('strong', null, focused.id ? focused.name : fallback, preview && ` · ${t('enabled')} ${preview.length}`),
            preview ? preview.join(' · ') || t('pkEmpty') : t((focused.id || value.defaultGroup) === OFF ? 'pkOff' : 'pkOn')) : t('none')),
          h('div', { className: 'pk-bottom' }, h('span', { className:'pk-text', title:t('pkHint') }, t('pkScope')),
            btn(t('cancel'), () => close(), busy), btn(t('pkApply'), applySelection, busy || !picked.length || (!policy && picked.length !== chosen.length), 'pk-apply', {title:t('pkHint')})))),
        admin && h('dialog', { ref: dialog, className: 'sm-pk-admin', 'aria-label': t('pkManage'), onKeyDown: e => e.stopPropagation(), onClose: () => { setAdmin(false); load(); anchor.current?.focus() } },
          h('div', { className: 'sm-pk-head' }, h('strong', null, t('pkManage')), iconBtn('close', t('close'), () => dialog.current.close())), h(Page, { initialPage: 'groups' })))
    }

    Object.assign(copy, {
      sideSkills: ['技能管理', 'Skill Manager'],
      sideReturn: ['返回会话', 'Back to conversation'],
    })
    function registerSidebar(ctx) {
      const id = 'dsh-skill-manager'
      function SkillPanel() {
        const heading = useId()
        const back = () => ctx.layout.selectPanel(null)
        return h('section', { className: 'sm-side', 'aria-labelledby': heading },
          h('style', null, `
.sm-side{box-sizing:border-box;display:flex;flex-direction:column;min-height:0;min-width:0;width:100%;height:100%;max-width:1060px;margin-inline:auto;padding:calc(var(--dsh-frame-top-clearance,0px) + 14px) clamp(12px,3vw,40px) 16px;gap:14px;color:var(--dsw-alias-label-primary);overflow:hidden}
.sm-side>header{display:flex;align-items:center;justify-content:space-between;gap:10px;flex:none;padding-inline:3px}
.sm-side>header h1{display:flex;align-items:center;gap:9px;font:inherit;font-size:20px;line-height:1.4;font-weight:600;margin:0}
.sm-side>header button{appearance:none;display:inline-flex;align-items:center;gap:5px;flex:none;border:none;background:none;color:var(--dsw-alias-label-secondary);cursor:pointer;font:inherit;font-size:13px;line-height:20px;padding:6px 9px;border-radius:9px}
.sm-side>header button:hover{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary)}
.sm-side>header button:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.sm-side>.sm2{flex:1 1 0;min-height:0;height:auto}
@media(max-width:520px){.sm-side>header h1{font-size:17px}.sm-side>header button{padding-inline:6px}}
`),
          h('header', null,
            h('h1', { id: heading }, icon('stack', 21), t('sideSkills')),
            btn([icon('back'), t('sideReturn')], back)),
          h(Page))
      }
      // The shell owns selection, collapsed tooltips, the More menu and pinning.
      ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: id }, SkillPanel))
      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist', id, order: 5, label: () => t('sideSkills'),
      }, ({ size }) => icon('stack', size)))
    }

    return {
      inject: ['slots', 'locale', 'layout'],
      apply(ctx) {
        const dict = index => Object.fromEntries(Object.entries(copy).map(([key, labels]) => [key, labels[index]]))
        ctx.effect(() => ctx.locale.register(NS, { zh: dict(0), en: dict(1) }))
        t = ctx.locale.bind(NS)
        registerSidebar(ctx)
        ctx.slots.inject('plugins.detail.actions', () => ctx.slots.register({
          name:'plugins.detail.actions', id:'skill-manager-update', order:10,
        }, ({subject}) => subject?.kind === 'bundle' && subject.pkg.name === 'dsh-skill-manager' ? h(UpdateButton,{version:subject.pkg.version}) : null))
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section', id: 'skill-manager', order: 30, label: () => t('title'),
        }, Page))
        ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
          name: 'conversation.input.left', id: 'skill-manager-input-group', order: 0,
        }, ({ sessionId }) => sessionId ? h(Picker, { key: sessionId, sessionId: String(sessionId) }) : null))
      },
    }
  },
})
