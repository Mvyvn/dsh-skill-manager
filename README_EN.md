# DSH Skill Manager 2

![Skill Manager](artwork/cover.jpg)

For DSH `^0.3.0-rc.2 || ^0.4.0-rc.1`. [中文说明](README.md) · [Change log](CHANGELOG.md) · [Session groups (previous UI)](artwork/groups-en.png)

Open **Skill Manager** from the sidebar or Settings. Translate selected names and descriptions on demand with the default DSH model. The cache is keyed by skill ID, original description and target language. Model charges may apply.

In **Settings → Skill Manager**, search the library, filter by source and status, and expand details to review paths and metadata issues. Bulk selection applies to matching rows only. Imports copy local sources into `$DSH_HOME/skills`. ZIP and folder uploads preview the actual skill names declared in YAML. Each batch accepts up to 500 files, 8 MiB each and 16 MiB total after decompression. Removing an imported copy removes that skill from groups and can delete its only copy. Check the paths first.

Under **Groups**, edit membership and enabled states in a draft, then save. Conflicting edits to the same group can be saved as a copy. The composer picker applies a persistent override to one session. Follow the default, enable all, disable all or choose a group. Deleting the default group enables managed skills by default. Sessions referring to a deleted group resume following the default.

Visibility is updated at the next agent step, not by renaming files. Project, built-in and unrelated skills remain independent; the manager guide stays available. Visibility is not an access-control boundary. Existing configuration is read from `$DSH_HOME/skill-mgmt.json`. Resolve legacy `.disable` files manually. After a crash, check for interrupted writes and `.skillmg-*` backups before removing any locks or temporary directories.

## Development

Run `npm ci --ignore-scripts --legacy-peer-deps`, `npm run check` and `npm test` in the source directory. DSH supplies the peer packages. Use the DSH plugin manager to install the local directory; keep linked source files and dependencies in place. The old installer and preset scripts are not used. For additional registry and tool tests, run `test/scope.test.js` and `test/manager.test.js` with Desktop's Electron in Node mode and `DSH_SCOPE_INTEGRATION=1` inside a DSH environment.

MIT · 沐云 (Mvyvn)
