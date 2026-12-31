[![DSH Skill Manager · Import skills, organize groups and choose one per session](https://cdn.jsdelivr.net/gh/Mvyvn/dsh-skill-manager@99b61de3a3b07a100f75d25c51524176ccf58cb0/artwork/cover.jpg)](artwork/cover.jpg)

<p align="center">
  <a href="https://github.com/deepseek-ai/deepseek-harness"><img alt="DeepSeek Harness Web" src="https://img.shields.io/badge/DSH-Web-4D6BFE?style=flat-square"></a>
  <a href="CHANGELOG.md"><img alt="Skill Manager 1.3.4" src="https://img.shields.io/badge/Skill_Manager-1.3.4-08796e?style=flat-square"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/License-MIT-92621a?style=flat-square"></a>
</p>

<p align="center">
  <a href="README.md">简体中文</a> · <b>English</b>　｜　<a href="#-installation">Install</a> · <a href="#-quick-start">Quick start</a> · <a href="#-skill-visibility">Skill visibility</a> · <a href="docs/README.md">Docs (中文)</a>
</p>

# DSH Skill Manager

Debug firmware in one [DeepSeek Harness Web](https://github.com/deepseek-ai/deepseek-harness) session and write a paper in another. Set **Embedded** as the default skill group, then pick **Writing** in the second session’s input bar. With the `scope` engine, the two sessions can use different skills at the same time.

[![Example: the default group includes build-cmake and can-debug. The writing session uses paper-lookup and docx.](https://cdn.jsdelivr.net/gh/Mvyvn/dsh-skill-manager@99b61de3a3b07a100f75d25c51524176ccf58cb0/artwork/groups-en.png)](artwork/groups-en.png)

## 📦 Installation

Run `dsh web` once to create the `web` profile. Then use the commands for your platform.

**Windows · PowerShell**

```powershell
git clone https://github.com/Mvyvn/dsh-skill-manager.git
cd dsh-skill-manager
powershell -ExecutionPolicy Bypass -File scripts/install.ps1
```

**macOS / Linux · Bash**

```bash
git clone https://github.com/Mvyvn/dsh-skill-manager.git
cd dsh-skill-manager
bash scripts/install.sh
```

**Stop and restart `dsh web`**. Refreshing the page is not enough. The interface is in Chinese: look for **Skill 管理** in Settings and **技能组** in the input bar. If the installer suggests adding the `skill-only` preset, [check the active engine](#-skill-visibility) first. You can skip that step with `scope`.

## 🎯 Quick start

1. **[Import skills](screenshots/ui-import.png)**. Go to Settings → Skill 管理 → 技能导入. Select skills and click 导入所选. Already imported them? Go straight to groups.
2. **[Create a group](screenshots/ui-groups.png)**. Open 分组管理, enter a name and click 新建分组. Click a card to add or remove a skill. Uncheck 启用 to disable it in just that group. A skill can belong to several groups.
3. **[Choose a group](screenshots/ui-picker.png)**. Click 设为默认 to set a default. Use 技能组 in the input bar to pick a different group for this session, or 跟随默认 to clear the override.

You can also ask the agent to check your setup before changing anything:

> Which skill group is this session using? List the enabled skills in that group without changing any groups or defaults.

Browser uploads accept `.zip` files and folders. Only text files are imported. Existing files are skipped. The limit is 2 MiB per file, with a 16 MB text limit per batch in the interface.

## 🔍 Skill visibility

Ask the agent to run `skillmg_get_config` and check `engine`. The default `auto` setting checks whether DSH supports per-session groups.

| Active engine | Who sees the change? | What happens to skill files? |
| :-- | :-- | :-- |
| `scope` | A session’s pick takes effect on its next step. Sessions without a pick follow the default. | A one-time migration restores old `SKILL.md.disable` files. Later switches save the selection without renaming skill files. |
| `rename` | Sessions share the same files, so switching groups can affect other sessions. | The plugin renames `SKILL.md` to `SKILL.md.disable` or back without editing the contents. |

**Disable all** applies to managed skills. The `skill-grouping` guide stays visible. Groups do not filter project or bundled skills outside the plugin’s scan results.

<details>
<summary><b>Using rename and still seeing a disabled skill?</b></summary>

DSH may be loading another copy from the project or a different source. On DSH 0.1.7 or later, you can restrict discovery to the import directory. Preview the change from the repository root first:

```bash
node scripts/apply-skill-only-preset.mjs --dry-run
```

To apply it, run the command again without `--dry-run`. The script backs up the profile’s `cordis.patch.yml`, builds `skill-only` from your installed `standard` preset and makes it the default. **Restart `dsh web`** to apply the change. Use `--refresh` after upgrading DSH to regenerate the preset. See [Multiple roots and preset migration (中文)](docs/how-it-works.md#5-多根加载问题与-skill-only-预设).

</details>

---

## ⚙️ Configuration and tools

<details>
<summary><b>Install location, scan directories and settings</b></summary>

`$DSH_HOME` defaults to `~/.dsh`. The installer copies `lib/`, `cordis.patch.yml` and `package.json` to `$DSH_HOME/profiles/web/node_modules/dsh-skill-manager/`. The plugin stores settings in `$DSH_HOME/skill-mgmt.json` and uses a cross-process lock for writes.

| Field | Purpose |
| :-- | :-- |
| `sourceDirs` / `importTarget` | By default, scan `~/.agents/skills` and `$DSH_HOME/skills` and import into the latter. |
| `groups` | Each group has an `id`, a `name` and a `skills` list. Each member has a `name` and an `enabled` flag. |
| `defaultGroup` | `null` enables all, `__all_off__` disables all, or supply a group ID. |
| `perSessionGroups` | Saved session picks. Following the default removes that session’s override. |
| `engine` | `auto` (default), `scope` or `rename`. |
| `disabled` / `scopeNormalized` | Legacy rename records and the completion flag for the one-time migration to `scope`. |

</details>

---

<details>
<summary><b>Agent tools: skillmg_*</b></summary>

| Action | Tools |
| :-- | :-- |
| Read settings, scan skills and list groups | `skillmg_get_config`, `skillmg_scan`, `skillmg_list_groups` |
| Import or delete an imported copy | `skillmg_import`, `skillmg_delete` |
| Create, update or delete a group | `skillmg_create_group`, `skillmg_update_group`, `skillmg_delete_group` |
| Set the default group | `skillmg_set_default_group` |
| Inspect or change a session’s group | `skillmg_get_session`, `skillmg_set_session_group` |
| Inspect the runtime skill catalog | `skillmg_debug_catalog` |

Group updates replace the membership list, so pass the full list. Deleting an imported copy also removes that skill from every group.

</details>

---

[How session groups work (中文)](docs/how-it-works.md#8-按会话的可见性引擎scope-engine) · [Changelog](CHANGELOG.md) · [Report an issue](https://github.com/Mvyvn/dsh-skill-manager/issues) · [MIT](LICENSE) © 2026 沐云 (Mvyvn)
