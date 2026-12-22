# Development handoff

How to install, use and test this repo is in the [README](../README.md). This file keeps the history and the
open points.

## History

- The skills were copied out of the original toolkit so they can evolve on their own, and provider-specific
  examples were removed.
- `orchestrate` moved from the legacy Herdr CLI to `hc` (terminal I/O) and `herdr-app` (panes).
- Agent support became config-driven adapters: OMP, OpenCode, Claude Code, Codex CLI, Cursor, Grok Build (`grok`),
  Pi, Agy, and custom commands. The old `grok-build agent` launcher was dropped; `grok-build` is now an alias of
  `grok`.
- `install.sh` links the skills into `~/.agents/skills` (or other folders), so `git pull` updates them.

## Open points

- No adapter has been run against a live model. Flags were checked against official docs, and Claude Code
  against its installed `--help`; see the README's agent table for each row.
- Status support per agent (OSC 7501) comes from public write-ups, not vendor docs. Confirm agy and omp on a real
  machine and set their `status` in `agents.mjs`.
- The readiness check for agents without status relies on a quiet screen and a dialog pattern
  (`DIALOG` in `herdr-agent.mjs`). Add a phrase there when a CLI shows a first-run dialog it misses.
- `agy models` and `codex debug models` can list models, but their output formats are unknown, so `--check`
  doesn't check those models yet.
- The model-list parsers for `pi`, `omp`, `opencode` and `grok` follow output formats that no public doc
  confirms. Capture real output into a fixture when one of them misbehaves.
