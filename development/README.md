# Development handoff

## What this repo is

A standalone, provider-neutral copy of two agent skills:

- `skills/spec/`: spec-driven development, from a small Lite spec to reviewed requirements, design, and tasks.
- `skills/orchestrate/`: multi-agent execution on Herdr, with config-driven agent adapters and isolated git worktrees.

`config/orchestrate.example.json` is a generic starting point. Local user config lives outside the repo at `~/.config/orchestrate/config.json`.

## What has been done

- Copied the skills out of the original toolkit checkout so they can evolve independently.
- Migrated `orchestrate` from the legacy Herdr CLI to `hc` for terminals and `herdr-app` for panes.
- Added adapter-based agent support for OMP, OpenCode, Claude Code, Codex CLI, Cursor, Grok, Pi, Agy, and custom config-defined commands.
- Added regression coverage for role resolution, agent adapters, Herdr lifecycle, and the spec checker.
- Removed provider-specific examples from the tracked setup.

## Making changes

Edit the files under `skills/`. Keep agent-specific behavior in `skills/orchestrate/scripts/agents.mjs`; keep role selection and validation in `roles.mjs`. Add or update fixtures for behavior changes.

Run the checks from the repo root:

```bash
node skills/orchestrate/scripts/test-agents.mjs
node skills/orchestrate/scripts/test-orchestrate.mjs
node skills/orchestrate/scripts/test-herdr-agent.mjs
node skills/spec/scripts/test-check-spec.mjs
```

They use temporary files and fake agent CLIs. They do not run model-backed agents.

To try the skills locally, copy the directories into `~/.agents/skills/` and start a new agent session. Copy `config/orchestrate.example.json` to `~/.config/orchestrate/config.json`, then replace the example model names with models available to your configured CLIs.

Check a local setup with:

```bash
node ~/.agents/skills/orchestrate/scripts/roles.mjs \
  --check --orchestrator <your-orchestrator-model>
```

`orchestrate` requires `hc` and `herdr-app` on `PATH`. Agent authentication, model availability, and provider settings remain the responsibility of each configured CLI.