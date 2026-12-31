[![DSH Skill Manager · 导入技能、整理分组、按会话选择](https://cdn.jsdelivr.net/gh/Mvyvn/dsh-skill-manager@99b61de3a3b07a100f75d25c51524176ccf58cb0/artwork/cover.jpg)](artwork/cover.jpg)

<p align="center">
  <a href="https://github.com/deepseek-ai/deepseek-harness"><img alt="DeepSeek Harness Web" src="https://img.shields.io/badge/DSH-Web-4D6BFE?style=flat-square"></a>
  <a href="CHANGELOG.md"><img alt="技能管理器 1.3.4" src="https://img.shields.io/badge/Skill_Manager-1.3.4-08796e?style=flat-square"></a>
  <a href="LICENSE"><img alt="MIT 许可证" src="https://img.shields.io/badge/License-MIT-92621a?style=flat-square"></a>
</p>

<p align="center">
  <b>简体中文</b> · <a href="README_EN.md">English</a>　｜　<a href="#-安装">安装</a> · <a href="#-第一次分组">第一次分组</a> · <a href="#-哪些技能会生效">技能可见性</a> · <a href="docs/README.md">文档</a>
</p>

# DSH Skill Manager

一个会话在调试固件，另一个在写论文。在 [DeepSeek Harness Web](https://github.com/deepseek-ai/deepseek-harness) 里把「嵌入式开发」设为默认组，再从写作会话的输入栏选「论文写作」。使用 `scope` 引擎时，两个会话就能同时使用不同的技能组。

[![分组示例：默认组包含 build-cmake 和 can-debug，当前写作会话选用 paper-lookup 和 docx。](https://cdn.jsdelivr.net/gh/Mvyvn/dsh-skill-manager@99b61de3a3b07a100f75d25c51524176ccf58cb0/artwork/groups-zh.png)](artwork/groups-zh.png)

## 📦 安装

先运行一次 `dsh web`，让 DSH 创建 `web` 配置档案。然后按系统选择一组命令。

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

安装后**停止并重新启动 `dsh web`**，只刷新网页不够。打开设置，确认能看到 **Skill 管理**，再到聊天输入栏找 **技能组**。如果脚本末尾提示安装 `skill-only` 预设，先[确认当前引擎](#-哪些技能会生效)；`scope` 不需要这一步。

## 🎯 第一次分组

1. **[导入技能](screenshots/ui-import.png)**：打开「设置 → Skill 管理 → 技能导入」，勾选需要的技能，点「导入所选」。已经导入的技能可以直接分组。
2. **[新建分组](screenshots/ui-groups.png)**：在「分组管理」输入组名，点「新建分组」。点技能卡片加入或移出该组，取消勾选「启用」则只在组内停用。一个技能可以加入多个组。
3. **[按会话选择](screenshots/ui-picker.png)**：把常用组「设为默认」。在输入栏打开「技能组」，选择另一组；要撤销单独选择，点「跟随默认」。

也可以让 AI 先检查，不急着改设置：

> 看看当前会话用的是哪个技能组，列出组内已启用的技能。只查询，不修改分组或默认设置。

从浏览器上传 `.zip` 或文件夹时，只导入文本文件，同名文件会跳过。单个文件上限为 2 MiB，整批文本按界面提示限制在 16 MB 以内。

## 🔍 哪些技能会生效

让 AI 调用 `skillmg_get_config`，查看返回的 `engine`。默认的 `auto` 模式会探测 DSH 是否支持按会话分组。

| 当前引擎 | 切组会影响谁？ | 技能文件会怎样？ |
| :-- | :-- | :-- |
| `scope` | 只影响选组的会话，下一步生效。未单独选组的会话跟随默认组。 | 首次迁移会恢复旧的 `SKILL.md.disable`。之后切组只更新配置和会话可见性，不再改名。 |
| `rename` | 多个会话共用同一套文件，切组会影响其他会话。 | 通过 `SKILL.md` 与 `SKILL.md.disable` 之间的原子改名启停技能，不改正文。 |

**全部禁用**只针对插件管理的技能。管理指南 `skill-grouping` 始终保留；插件未扫描到的项目技能和内置技能不受分组控制。

<details>
<summary><b>仅限 rename：切组后仍能看到同名技能？</b></summary>

DSH 可能还从项目目录或其他来源加载了同名副本。在 DSH 0.1.7 或更新版本上，如需让预设只扫描导入目录，先在仓库根目录预览变更：

```bash
node scripts/apply-skill-only-preset.mjs --dry-run
```

确认后，去掉 `--dry-run` 再执行。脚本会备份配置档案的 `cordis.patch.yml`，根据本机的 `standard` 生成 `skill-only` 并设为默认预设。**重启 `dsh web`** 后生效。升级 DSH 后可以用 `--refresh` 重新生成。参见[多来源加载与预设迁移](docs/how-it-works.md#5-多根加载问题与-skill-only-预设)。

</details>

---

## ⚙️ 配置与工具

<details>
<summary><b>安装位置、扫描目录与配置字段</b></summary>

`$DSH_HOME` 默认为 `~/.dsh`。安装脚本把 `lib/`、`cordis.patch.yml` 和 `package.json` 复制到 `$DSH_HOME/profiles/web/node_modules/dsh-skill-manager/`。插件将配置写入 `$DSH_HOME/skill-mgmt.json`，写入时使用跨进程锁。

| 字段 | 用途 |
| :-- | :-- |
| `sourceDirs` / `importTarget` | 默认扫描 `~/.agents/skills` 和 `$DSH_HOME/skills`，导入到后者。 |
| `groups` | 各组的 `id`、`name` 和成员列表 `skills`；每个成员有 `name` 与 `enabled`。 |
| `defaultGroup` | `null` 表示全部启用，`__all_off__` 表示全部禁用，也可以是指定的组 ID。 |
| `perSessionGroups` | 按会话保存的选择。「跟随默认」会删除该会话的单独设置。 |
| `engine` | `auto`（默认）、`scope` 或 `rename`。 |
| `disabled` / `scopeNormalized` | 旧引擎的改名记录，以及是否完成向 `scope` 的一次性迁移。 |

</details>

---

<details>
<summary><b>AI 可调用的 skillmg_* 工具</b></summary>

| 操作 | 工具 |
| :-- | :-- |
| 查看配置、扫描技能、列出分组 | `skillmg_get_config`、`skillmg_scan`、`skillmg_list_groups` |
| 导入或删除导入副本 | `skillmg_import`、`skillmg_delete` |
| 新建、更新或删除分组 | `skillmg_create_group`、`skillmg_update_group`、`skillmg_delete_group` |
| 设置默认组 | `skillmg_set_default_group` |
| 查询或切换会话组 | `skillmg_get_session`、`skillmg_set_session_group` |
| 查看运行时技能目录 | `skillmg_debug_catalog` |

更新分组时要传入完整成员列表。删除导入副本会同时将该技能从所有分组移除。

</details>

---

[会话分组原理](docs/how-it-works.md#8-按会话的可见性引擎scope-engine) · [更新记录](CHANGELOG.md) · [反馈问题](https://github.com/Mvyvn/dsh-skill-manager/issues) · [MIT](LICENSE) © 2026 沐云 (Mvyvn)
