# Agent skills for SWABHIMAAN

Copied from their authors on 2026-12-31, so a session gets the version that was read and nothing updates by itself. Claude Code reads `.claude/skills`. Codex reads `.agents/skills`, a link to the same folder.

The project's design rules and `mobile/src/ui/tokens.ts` win over any skill. Several skills are written for the web: in the Expo app, take the idea and build it natively.

| Skill | Use it for | Source and commit | License | Changed here |
| --- | --- | --- | --- | --- |
| `impeccable` | Design, critique, polish | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) `98b3a9d`, `plugin/skills/impeccable` | Apache 2.0 | `scripts/` removed (it downloads a compiled engine and contacts impeccable.style); note added under Setup |
| `improve-ui` | Read-only UI audit that writes plans | [ibelick/skills](https://github.com/ibelick/skills) `301548b` | MIT | No |
| `ui-ux-pro-max` | Searchable UX rules, has a React Native set | [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) `c5bf3c9` | MIT | Its own tests removed |
| `better-accessibility` | Labels, focus, targets, screen readers | [jakubkrehel/skills](https://github.com/jakubkrehel/skills) `46f3c57` | MIT | No |
| `react-native-best-practices` | Speed, memory, lists, bundle size | [callstackincubator/agent-skills](https://github.com/callstackincubator/agent-skills) `59e9d17` | MIT | Screenshots (6 MB) removed, so image links are empty |
| `animate-expo` | Building motion in Expo | [emilkowalski/skills](https://github.com/emilkowalski/skills) `3ee2f06` | MIT | No |
| `improve-animations` | Reviewing existing motion | [emilkowalski/skills](https://github.com/emilkowalski/skills) `3ee2f06` | MIT | No |
| `grill-me`, `grilling` | Questions before a big decision | [mattpocock/skills](https://github.com/mattpocock/skills) `558baad` | MIT | One question at a time |
| `nano-coding` | Small, lean code changes | [NVlabs/nanolize](https://github.com/NVlabs/nanolize) `7971439`, `nano-skill` | Apache 2.0 | No |

None of these adds a hook or an MCP server. The only code is the Python search in `ui-ux-pro-max`, which reads local files and makes no network calls.

## Installed per person, not from this repository

Context Mode is a Claude Code and Codex plugin (Elastic License 2.0) and needs Node 24.15 or newer:

```sh
claude plugin marketplace add mksglu/context-mode
claude plugin install context-mode@context-mode
```

nanolize rewrites a whole repository with many paid agent sessions. Never run it on this app without the owner's go-ahead:

```sh
uv tool install --python 3.12 git+https://github.com/NVlabs/nanolize.git
claude plugin marketplace add https://github.com/NVlabs/nanolize.git
claude plugin install nanolize@nanolize
```
