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
- `herdr-agent.mjs launch` sends the prompt right after opening the pane. `hc run` with a template waits for the
  agent's first status report (or quiet output) before its opening message; switching to it would stop a prompt
  from landing before the agent is ready.
- Which agents report status to Herdr (OSC 7501) isn't documented. `hc wait` depends on it.
- `agy models` and `codex debug models` can list models, but their output formats are unknown, so `--check`
  doesn't check those models yet.
- The model-list parsers for `pi`, `omp`, `opencode` and `grok` follow output formats that no public doc
  confirms. Capture real output into a fixture when one of them misbehaves.
