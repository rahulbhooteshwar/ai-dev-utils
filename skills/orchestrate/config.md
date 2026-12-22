---
description: >-
  The local config that binds each role to an agent CLI and a model: built-in adapters, custom agents, the
  config format, facts and preferences, and an example. Read when roles.mjs --check fails or when binding a role.
---

# Config

The skill names roles only ([roles.json](roles.json)). Each user binds them in a local file that is never
committed: `--config <file>`, else `$ORCHESTRATE_CONFIG`, else `~/.config/orchestrate/config.json`.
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

Each `roles.<role>` binding names an adapter in `agent` and passes `model` (and optional `effort`) to it. The
adapter turns them into the CLI's own flags. The launch argv is always
`command + modelArgs + effortArgs + adapter flags + binding flags`; `effortArgs` is left out when the binding has no
`effort`.

### Built-in adapters

| `agent` | Aliases | Command | Model | Effort | `--check` lists models with | `status` |
|---|---|---|---|---|---|---|
| `claude` | `claude-code` | `claude` | `--model` | `--effort` | (not checked) | yes, from 2.1.295 |
| `codex` | `codex-cli` | `codex` | `--model` | `-c model_reasoning_effort=` | (not checked) | yes, from 0.163.0 |
| `cursor` | `cursor-agent` | `cursor-agent` | `--model` | (in the model name) | `cursor-agent --list-models` | no |
| `grok` | `grok-build`, `grok-build-cli` | `grok` | `--model` | `--effort` | `grok models` | yes, from 1.0.52 |
| `pi` | | `pi` | `--model` | `--thinking` | `pi --list-models` | yes |
| `omp` | `oh-my-pi` | `omp` | `--model` | `--thinking` | `omp models --json` | unknown |
| `opencode` | `open-code` | `opencode` | `--model` | (in its config) | `opencode models` | yes, OpenCode 2.2.0 and later |
| `agy` | | `agy` | `--model` | `--effort` | (not checked) | unknown |

`status` says whether the CLI reports its state to Herdr (OSC 7501), which is how `hc wait` knows a turn ended.
For `no` and `unknown`, `herdr-agent.mjs` waits for the attempt's done file instead, and `--check` names the
agent. An older CLI than the version shown reports nothing: update it, or override `status` to `no`.

An alias works anywhere a kind does. `grok` is xAI's Grok Build CLI, which replaces the Cursor CLI;
`cursor` stays for accounts still on `cursor-agent`. "Not checked" means `--check` reports
"model not checked", which is expected, not an error; the same happens when a list command fails to run.

`roles.mjs show` prints `agent` (the kind as written in the binding), `command` (the full argv, executable first)
and `args` (the same without the executable, kept for compatibility). Launch `command`, never `args` alone.

### Custom and override agents

`agents` overrides a built-in (key = its canonical kind) or adds a new kind. An alias can't be a key.

```json
"agents": {
  "my-agent": {
    "command": ["my-agent"],
    "modelArgs": ["--model", "{model}"],
    "effortArgs": ["--thinking", "{effort}"],
    "flags": ["--some-default"],
    "listModels": {"command": ["my-agent", "models"], "format": "lines"}
  }
}
```

- `extends` (custom kinds only): start from a built-in, then override fields.
- `command`: the interactive executable's argv prefix. Required for a new kind without `extends`.
- `modelArgs`, `effortArgs`: argv with `{model}` and `{effort}` placeholders. Use `[]` for a CLI with no effort
  flag.
- `flags`: string or array, added to every launch of this agent.
- `status`: `yes`, `no` or `unknown` (the default for a new kind): whether the CLI reports status to Herdr.
- `listModels`: `null` (model not checked), or `{command, format}`. Formats: `lines` (one model per line),
  `first-column` (first word of each line), `cursor-table` (first word of lines containing ` - `),
  `provider-table` (`provider model` columns, header skipped), `grok-list` (`- model` bullets), `omp-json`
  (`models[]` with `selector`, `id`, `provider`), and `json-selectors` or its synonym `json-fields`, which take
  `path` (default `models`) and `fields` (default `["selector", "id"]`).

## Format

- `roles.<role>`: one binding, or an ordered list of candidates (recommended for `reviewer`, so it never runs on
  the orchestrator's model). A binding has:
  - `agent`: a built-in kind, an alias, or a key from `agents`.
  - `model`: as the agent's list command prints it (`provider/id` for pi and opencode), or an alias the CLI
    accepts (such as `opus` for claude). A value like `<...>` counts as unbound.
  - `effort` (optional): passed through the adapter's effort flag. Values depend on the CLI and model, usually
    `low`, `medium`, `high`, `xhigh` or `max`.
  - `flags` (optional, string or array): more arguments, typically a permission mode so the executor doesn't stop
    on every prompt. The README's agent table lists the useful ones per CLI.
- With `--orchestrator <model>`, model names are compared ignoring provider prefixes, effort words and version
  numbers, so `claude-opus-5-5` and `claude-opus-4-7` are one family. `show` and `--check` pick the first
  candidate that differs from the orchestrator; `list <role>` prints every differing candidate, one per family,
  for a review panel.
- `orchestratorModels` (optional): names `--check --orchestrator` accepts even when no binding or CLI lists them.
  It configures no executor.
- `agents` (optional): overrides and custom agents, above.
- `facts`: what the orchestrator must know about this machine or its agents, one sentence each.
- `preferences`: the user's standing rules, one sentence each.

`roles.mjs --check` prints the facts and preferences. Keep credentials out of the config; agents read them from
their own login or environment.

## Example

```json
{
  "roles": {
    "implementer": { "agent": "codex", "model": "<cheaper model>", "effort": "medium",
                     "flags": "--sandbox workspace-write --ask-for-approval on-request" },
    "verifier": { "agent": "pi", "model": "<provider>/<small model>", "effort": "high" },
    "fact-checker": { "agent": "opencode", "model": "<provider>/<small model>" },
    "reviewer": [
      { "agent": "claude", "model": "opus", "effort": "high", "flags": "--permission-mode acceptEdits" },
      { "agent": "grok", "model": "<stronger model>", "effort": "high" }
    ]
  },
  "orchestratorModels": ["claude-opus-5-5"],
  "facts": ["The verifier is a small model."],
  "preferences": [
    "Commit to the working branch only with my approval; per-phase commits are approved.",
    "Don't confirm bindings."
  ]
}
```

With `--orchestrator claude-opus-5-5`, the reviewer skips `opus` (same family) and runs on grok.
