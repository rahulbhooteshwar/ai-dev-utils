---
description: >-
  The local config that binds each role to an agent CLI launched by herdr-app/hc through
  scripts/herdr-agent.mjs (pi, cursor, claude, codex, agy or grok) and a model, with the
  config's facts and preferences and a filled-in example. Read when roles.mjs --check fails
  or when binding a role.
---

# Config

The skill names roles only ([roles.json](roles.json)). Each user binds them in a local file that is never
committed: `--config <file>`, else `$ORCHESTRATE_CONFIG`, else `~/.config/orchestrate/config.json`.
Roles are agent CLIs launched by herdr-app/hc through scripts/herdr-agent.mjs; there is no legacy
`herdr agent start --kind`, no `herdr` executable requirement, and no HERDR_PANE_ID requirement.
`node scripts/roles.mjs --check --orchestrator <model>` prints every role's binding and exits 1 when a required
role has none, an agent CLI or `hc`/`herdr-app` is missing, a CLI doesn't list a bound model, a list role is
checked without `--orchestrator`, `--orchestrator` is generic or unknown, or `reviewer` (or a list role) has no
candidate distinct from `--orchestrator`.

## Roles

| Role | Required | Falls back to | Does |
|---|---|---|---|
| `implementer` | yes | | Implements one phase, one commit per task; prepares minor fixes; drafts the pull request text |
| `verifier` | yes | | Checks a candidate against its phase's requirements; runs the Lite final review unless a config fact marks `verifier` as a small model |
| `reviewer` | yes | | The stronger model: design, adversarial, delta, code and Standard final reviews (plus Lite final review when a config fact marks `verifier` as a small model), risky or high-context phases, BLOCKED tasks |
| `fact-checker` | | `verifier` | Checks every factual claim and cited line of a spec document |
| `researcher` | | `fact-checker` | Writes research digests |

Bind the high-volume roles (implementer, verifier, fact-checker) to a cheaper model and the reviewer to a
stronger one.

## Adapter model

Each `roles.<role>` binding selects an *adapter* via `agent` and passes a *model* to that adapter. The adapter translates `model` and `effort` into the CLI's native flags. `orchestratorModels` only validates the value passed as `--orchestrator <model>` — it does not configure executors or add adapters.

### Built-in adapters

Config kinds: `pi`, `cursor`, `claude`, `codex`, `agy`, `grok`, `grok-build`, `omp`, `opencode`. Aliases (accepted wherever a kind is): `cursor-agent`, `claude-code`, `codex-cli`, `grok-build-cli`, `oh-my-pi`, `open-code`. `grok-build-cli` aliases native `grok`. `grok-build` is a separate built-in adapter for a Cursor-compatible `grok-build agent` launcher. `model` is passed to the adapter; the adapter decides the CLI flag.

| Config `agent` | Executable / command | Model flag | Effort flag | Model-list support |
|---|---|---|---|---|
| `pi` | `pi` | `--model <model>` | `--thinking <effort>` | `pi --list-models` |
| `cursor` | `cursor-agent` | `--model <model>` | (in model name) | `cursor-agent --list-models` |
| `claude` | `claude` | `--model <model>` | `--effort <effort>` | none — "model not checked" |
| `codex` | `codex` | `--model <model>` | `-c model_reasoning_effort=<effort>` | none — "model not checked" |
| `agy` | `agy` | `--model <model>` | `--effort <effort>` | none — "model not checked" |
| `grok` | `grok` | `--model <model>` | `--reasoning-effort <effort>` | `grok models` |
| `grok-build` | `grok-build agent` | `--model <model>` | (in model name) | `grok-build agent --list-models` |
| `omp` | `omp` | `--model <model>` | `--thinking <effort>` | `omp models --json` |
| `opencode` | `opencode` | `--model <model>` | (in config) | `opencode models` |

Detail: OMP is `omp --model <model> --thinking <effort>`; OpenCode is `opencode --model <model>` with `opencode models`; Claude Code is `claude --model <model> --effort <effort>` with no list; Codex is `codex --model <model> -c model_reasoning_effort=<effort>` with no list; Cursor is `cursor-agent --model <model>`; native Grok is `grok --model <model> --reasoning-effort <effort>` with `grok models`; the `grok-build` adapter launches a Cursor-compatible `grok-build agent --model <model>` and lists models with `grok-build agent --list-models`.

`roles.mjs show` exposes the config kind as `agent`; `command` is the complete argv including the executable, and `args` is the same list without the executable, kept for compatibility and not to be used alone to launch.

### Custom and override agents

`agents` defines overrides for built-ins and wholly custom adapters. Keys are config kinds (may shadow a built-in or introduce a new one); aliases cannot be redefined as keys — use the canonical kind.

```json
"agents": {
  "my-agent": {
    "command": ["my-agent"],
    "modelArgs": ["--model", "{model}"],
    "effortArgs": ["--thinking", "{effort}"],
    "listModels": {"command": ["my-agent", "models"], "format": "lines"}
  }
}
```

- `extends` (optional): inherit from a built-in, then override selected fields.
- `command` (required for new agents): argv prefix for the interactive executable, e.g. `["my-agent"]` or `["opencode"]`.
- `modelArgs` / `effortArgs`: argv fragments with `{model}` / `{effort}` placeholders, e.g. `["--model", "{model}"]` or `["-c", "model_reasoning_effort={effort}"]`. Omit `effortArgs` when the CLI has no effort flag. The adapter substitutes and appends them after `command` and `flags`.
- `flags` (optional, string or array): extra argv appended for every launch of that agent.
- `listModels` (optional): how `--check` validates `model`. `null` means "model not checked" (skip validation, as for `claude`/`codex`). Otherwise an object with `command` (argv) and `format`: `cursor-table`, `provider-table`, `grok-list`, `lines`, `omp-json`, `json-selectors`, `json-fields`. For `json-*`, the object also carries selector/field config per adapter docs.
- Aliases resolve before lookup, so `grok-build` in a role binding runs the `grok` adapter/executable.

## Format

- `roles.<role>` is either a single binding object or an ordered list of candidate bindings (recommended for
  `reviewer`, so the reviewer never matches the orchestrator's model):
  - `agent`: one of the built-in kinds or a key from `agents`, or any alias thereof. Canonical kinds: `pi`, `cursor`, `claude`, `codex`, `agy`, `grok`, `grok-build`, `omp`, `opencode`.
  - `model`: as the agent's list command prints it (`provider/id` for pi), or a model alias for claude (such as `sonnet`). Adapters with no list (`claude`, `codex`, `agy`, or any custom with `listModels: null`) report "model not checked" — this is expected, not an error.
  - `effort` (optional): mapped by the adapter to its effort flag (see table). Cursor models carry effort in the model name.
  - `flags` (optional): more arguments for the agent, as a string or array, e.g. `"--trust --auto-review"` for Cursor or `"--permission-mode auto"` for Claude/Grok.
  When `--orchestrator <model>` is passed, `roles.mjs` normalizes model names (ignoring provider prefixes and
  effort/version suffixes) and picks the first candidate that doesn't match the orchestrator.
  `roles.mjs list <role> [--orchestrator <model>]` instead prints every candidate that differs from the
  orchestrator, one per model family, as JSON, so a review panel can fan out to several reviewers. Versions of one
  family, such as `claude-opus-5-5` and `claude-opus-4-7`, count as one.
- `orchestratorModels` (optional): model names the orchestrator itself may use. `--check --orchestrator <model>` accepts a name on this list instead of reporting that it matches no config or CLI model. It does not configure executors.
- `agents` (optional): overrides/custom agents as described above.
- `facts`: things the orchestrator must know about this machine or its agents, one sentence each.
- `preferences`: the user's standing rules, one sentence each.

`roles.mjs --check` prints the facts and preferences. No credentials or tokens in the config; agents read them
from the environment.

## Examples

Default example — Cursor is installed here, so it is the default:

```json
{
  "roles": {
    "implementer": { "agent": "pi", "model": "<provider>/<cheaper model>" },
    "verifier": { "agent": "cursor", "model": "<small verifier model>", "flags": "--trust --auto-review" },
    "reviewer": [
      { "agent": "cursor", "model": "<stronger model A>", "flags": "--trust --auto-review" },
      { "agent": "cursor", "model": "<stronger model B>", "flags": "--trust --auto-review" }
    ]
  },
  "facts": [
    "Never pass --force or --yolo to a Cursor agent; under --auto-review a long silent wait usually means an approval prompt, so read the agent before assuming a hang."
  ],
  "preferences": [
    "Commit to the working branch only with my approval; per-phase commits are approved.",
    "Don't confirm bindings."
  ]
}
```

Illustrative OMP / OpenCode roles (separate examples — JSON has no comments, so keep the default above intact):

```json
{
  "roles": {
    "implementer": { "agent": "opencode", "model": "anthropic/claude-sonnet-4-20250514" },
    "verifier": { "agent": "omp", "model": "synthetic/jules-gemini-3-pro-HIGH", "effort": "high" },
    "reviewer": { "agent": "omp", "model": "zai/glm-4.7", "effort": "high" }
  }
}
```

```json
{
  "roles": {
    "implementer": { "agent": "codex", "model": "gpt-5.2", "effort": "high" },
    "reviewer": { "agent": "claude", "model": "claude-opus-5-5-medium", "effort": "high" }
  }
}
```
