# ai-dev-utils

Two agent skills that work with any coding agent that reads `SKILL.md` folders:

- **`spec`**: spec-driven development. The agent sizes the process to the work (no spec, a Lite `spec.md`, or
  Standard requirements, design and tasks), gets each document approved, and marks a task Done only with saved
  evidence. A bundled checker validates the files.
- **`orchestrate`**: runs a spec with several agents. Your main agent writes the spec and decides; cheaper
  executor agents research, review, implement and verify in [Herdr](https://herdr.dev) panes, each implementer
  in its own git worktree, and scripts gate every candidate.

`orchestrate` builds on `spec`; `spec` works on its own.

## Install

Needs Node.js 18 or later. `orchestrate` also needs [Herdr](https://herdr.dev/download/) (`hc` from herdr-core and
the `herdr-app` window) plus the agent CLIs you bind.

```bash
git clone https://github.com/rahulbhooteshwar/ai-dev-utils.git
cd ai-dev-utils
./install.sh --config
```

This links `skills/spec` and `skills/orchestrate` into `~/.agents/skills/`, and copies
`config/orchestrate.example.json` to `~/.config/orchestrate/config.json` if you have none. To update, run
`git pull`: the links pick up the change. Start a new agent session after installing or updating.

| Option | Does |
|---|---|
| `--dir <folder>` | Link into another skills folder instead, for example `--dir ~/.claude/skills`; repeat for several |
| `--config` | Copy the example orchestrate config when none exists |
| `--uninstall` | Remove only the links that point into this checkout |

An existing folder with a skill's name is never overwritten.

## Use `spec`

Ask your agent in plain words. It says which level it picked and why, and you can change it.

| You say | The agent |
|---|---|
| "Write a spec for exporting large reports" | Researches, asks its questions, writes `requirements.md`, asks you to approve |
| "Lite spec for renaming the status column" | Writes one `spec.md`, asks once |
| "Bugfix spec: the export times out above 10,000 rows" | Reproduces the bug, writes `bugfix.md` |
| "Approved" | Marks the document Approved and writes the next one |
| "Start task 1.1" | Implements it, saves the evidence, marks it Done |
| "All tasks are done" | Runs the final review over the full diff and marks the spec Done |

Specs live in `docs/specs/<name>/` in the repo they change, or in a folder you name. Validate one by hand with
`node ~/.agents/skills/spec/scripts/check-spec.mjs <spec-folder>` (prints nothing when valid). The full process
for people is in [skills/spec/README.md](skills/spec/README.md).

## Use `orchestrate`

1. Bind roles to agents in `~/.config/orchestrate/config.json` (format: [config.md](skills/orchestrate/config.md)).
   Put cheaper models on `implementer` and `verifier`, and a stronger one, different from your main agent's, on
   `reviewer`.
2. Check the setup, naming the model your main agent runs on:

   ```bash
   node ~/.agents/skills/orchestrate/scripts/roles.mjs --check --orchestrator <your model>
   ```

   It exits 0 and prints a `bindings: <hash>` line when every required role is bound, every CLI is on `PATH` and
   every listed model exists.
3. Start Herdr, open your main agent in it, and ask: "Orchestrate a spec for <the work>", or "Run
   docs/specs/<name> with agents". The agent confirms the bindings once, writes and reviews the spec with you,
   then runs each phase in panes and reports back after each one.

Nothing is pushed and no pull request is opened without asking you.

### Roles

| Role | Required | Falls back to | Does |
|---|---|---|---|
| `implementer` | yes | | Implements one phase, one commit per task; drafts the pull request text |
| `verifier` | yes | | Checks a candidate against its requirements; Lite final review |
| `reviewer` | yes | | Design, adversarial, code and final reviews; must differ from the orchestrator's model |
| `fact-checker` | | `verifier` | Checks every factual claim in a spec document against the code |
| `researcher` | | `fact-checker` | Writes research digests with `file:line` for each fact |

## Supported agents

Set `agent` in a role binding to one of these. `model` and `effort` become the flags shown; anything in `flags`
is appended as is. "Flags checked" says how each row was verified on 2026-12-21: **run** means against the
installed CLI's `--help`, **docs** against its official documentation, **no** means no public documentation was
found.

| `agent` (aliases) | Launches | Model | Effort | Model list for `--check` | Reports status to Herdr | Useful `flags` for executors | Flags checked |
|---|---|---|---|---|---|---|---|
| `claude` (`claude-code`) | `claude` | `--model` (`opus`, `sonnet`, or a full name) | `--effort` | none | yes, from 2.1.295 | `--permission-mode acceptEdits` or `auto` | run |
| `codex` (`codex-cli`) | `codex` | `--model` | `-c model_reasoning_effort=` | none | yes, from 0.163.0 | `--sandbox workspace-write --ask-for-approval on-request` | docs |
| `cursor` (`cursor-agent`) | `cursor-agent` | `--model` | in the model name | `cursor-agent --list-models` | no | `--sandbox enabled`; avoid `--force` | docs (legacy Cursor plans) |
| `grok` (`grok-build`, `grok-build-cli`) | `grok` (Grok Build) | `--model` | `--effort` | `grok models` | yes, from 1.0.52 | `--sandbox`, `--allow`/`--deny`; avoid `--always-approve` | docs |
| `pi` | `pi` | `--model provider/id` | `--thinking` | `pi --list-models` | yes | | docs |
| `omp` (`oh-my-pi`) | `omp` | `--model` | `--thinking` | `omp models --json` | unknown | `--tools <list>` | partly: `--thinking` and `--json` undocumented |
| `opencode` (`open-code`) | `opencode` | `--model provider/id` | set in opencode's config | `opencode models` | OpenCode 2.2.0 and later | | docs, except the TUI's `--model` |
| `agy` | `agy` | `--model` | `--effort` | none (`agy models` exists, format unknown) | unknown | `--mode accept-edits` | docs |

Cursor is now part of xAI: Grok Build (`grok`) replaces the Cursor CLI, and `cursor-agent update --channel grok`
switches an install over. Use `cursor` while your plan is still on `cursor-agent`, and `grok` after.

**Status reporting.** Herdr knows an agent finished its turn only when the agent reports its status (OSC 7501); it
never guesses from the screen. The helper uses `hc wait` for agents that report status, and for the rest waits for
a done file that every prompt asks the agent to write. Before sending a prompt it waits until the agent is ready
(its first status report, or a screen that stops changing), and it refuses to send into a trust or sign-in dialog.
**Environment.** Herdr starts an explicit command with its core's environment, which holds only your login shell's
exports (`~/.zprofile`), not what an interactive shell adds (`~/.zshrc`). So the helper launches every agent through
your interactive `$SHELL` (`$SHELL -i -c 'exec "$@"' ...`), the same way a tab you open by hand gets API keys from
`~/.zshrc`. Keys never appear on a command line.

Status support comes from public write-ups dated December 2026, not vendor docs; override `status` in your config
if yours behaves differently.

None of these were run against a live model here: the tests use fake CLIs. The model-list parsers follow each
CLI's output as the original author saw it; if `--check` reports a model as missing that the CLI accepts, compare
the list command's output with the parser in `skills/orchestrate/scripts/agents.mjs`.

### Adding or changing an agent

Without code: add an `agents` entry to your config ([config.md](skills/orchestrate/config.md#custom-and-override-agents)),
for example:

```json
"agents": {
  "gemini": {
    "command": ["gemini"],
    "modelArgs": ["--model", "{model}"],
    "effortArgs": [],
    "listModels": null
  }
}
```

As a built-in: add it to `BUILTINS` (and any alias to `ALIASES`) in `skills/orchestrate/scripts/agents.mjs`, add a
case to `test-agents.mjs`, and add a row to the table above and to config.md.

## Development

Edit the files under `skills/`. Agent-specific behavior belongs in `agents.mjs`, role selection in `roles.mjs`.
Every behavior change gets a fixture. Run all checks from the repo root; they use temp folders and fake CLIs:

```bash
node skills/orchestrate/scripts/test-agents.mjs
node skills/orchestrate/scripts/test-orchestrate.mjs
node skills/orchestrate/scripts/test-herdr-agent.mjs
node skills/spec/scripts/test-check-spec.mjs
sh tests/test-install.sh
```

Each prints nothing (or one pass line) and exits 0 on success. `test-orchestrate.mjs` regenerates its expected
output with `UPDATE_EXPECTED=1`; review the diff before committing it.
