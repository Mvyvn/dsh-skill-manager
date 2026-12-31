---
name: skill-grouping
description: DSH 技能管理器 2：扫描、导入、上传和删除本地技能，编辑分组、切换会话覆盖或全局默认，诊断技能的实际可见性。
---

# DSH 技能管理器

- `skillmg_get_config` 显示默认策略、来源、导入目标与版本标记 revision。`skillmg_get_session` 显示当前会话 ID、实际分组及是否覆盖了默认设置。
- `skillmg_scan` 列出来源和目标的本地技能。disabled 是当前会话策略，diskDisabled 是旧版改名留下的状态，problem 标注异常。`skillmg_debug_catalog` 可检查当前运行目录里实际生效的来源和调用权限。
- 只切换本会话：`skillmg_set_session_group` 传 session_id 和 group_id。空字符串恢复跟随默认，`__all_on__` 单独全开，`__all_off__` 单独全关，也可填普通组 ID。选择会保存，下一步按会话过滤，不会改名磁盘文件。
- 多组组合：`skillmg_set_session_group` 传 session_id 和 group_ids（非空普通组 ID 数组），不要同时传 group_id。各组启用成员取并集；`skillmg_get_session` 的 activeGroup 在多选时为数组。删除其中一组只移除该组，最后一组删除后恢复跟随。
- 全局默认：`skillmg_set_default_group` 只影响跟随默认的会话。空字符串表示全开，`__all_off__` 全关。只控制受管的本地技能，保留管理指南，项目和内置技能有独立来源。
- `skillmg_list_groups` 查看成员。`skillmg_create_group` 建空组，`skillmg_update_group` 提交完整的 `[{name,enabled}]`，可同时修改显示名 name。组外成员和禁用成员都不启用。`skillmg_delete_group` 清理对应覆盖；删除默认组会恢复默认全开。
- `skillmg_import` 根据扫描返回的名称导入，`skillmg_upload` 提交按技能文件夹组织的文件。默认选 overwrite=false。检查逐项报告。`skillmg_delete` 会移除目标副本及其所有分组成员记录，另一个来源的副本会保留；操作前核实原件和备份。
- 编辑时可传 revision 防止覆盖新改动；若冲突，先重新读取并合并用户想保留的修改。配置存于 `$DSH_HOME/skill-mgmt.json`，损坏时先备份再修复。
