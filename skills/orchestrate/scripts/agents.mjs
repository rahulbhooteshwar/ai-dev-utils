#!/usr/bin/env node
// Dependency-free ESM agent adapter module.
//
// status says whether the CLI reports its state to Herdr through OSC 7501 ("yes", "no" or "unknown"), and
// statusSince the first version that does. Herdr never infers status from the screen, so herdr-agent.mjs waits on
// a done file instead for an agent without it. Sources, checked 2026-12-21: Claude Code 2.1.295, Codex
// rust-v0.163.0, Grok Build 1.0.52 and OpenCode 2.2.0 (OpenCode 2 only) added it; pi has it; the Cursor CLI
// doesn't; nothing public covers agy or omp.
import { spawnSync } from "node:child_process";

const BUILTINS = {
  pi: {
    command: ["pi"],
    status: "yes",
    modelArgs: ["--model", "{model}"],
    effortArgs: ["--thinking", "{effort}"],
    listModels: { command: ["pi", "--list-models"], format: "provider-table" },
  },
  cursor: {
    command: ["cursor-agent"],
    status: "no",
    modelArgs: ["--model", "{model}"],
    effortArgs: [],
    listModels: { command: ["cursor-agent", "--list-models"], format: "cursor-table" },
  },
  claude: {
    command: ["claude"],
    status: "yes",
    statusSince: "2.1.295",
    modelArgs: ["--model", "{model}"],
    effortArgs: ["--effort", "{effort}"],
    listModels: null,
  },
  codex: {
    command: ["codex"],
    status: "yes",
    statusSince: "0.163.0",
    modelArgs: ["--model", "{model}"],
    effortArgs: ["-c", "model_reasoning_effort={effort}"],
    listModels: null,
  },
  agy: {
    command: ["agy"],
    status: "unknown",
    modelArgs: ["--model", "{model}"],
    effortArgs: ["--effort", "{effort}"],
    listModels: null,
  },
  grok: {
    command: ["grok"],
    status: "yes",
    statusSince: "1.0.52",
    modelArgs: ["--model", "{model}"],
    effortArgs: ["--effort", "{effort}"],
    listModels: { command: ["grok", "models"], format: "grok-list" },
  },
  omp: {
    command: ["omp"],
    status: "unknown",
    modelArgs: ["--model", "{model}"],
    effortArgs: ["--thinking", "{effort}"],
    listModels: { command: ["omp", "models", "--json"], format: "omp-json" },
  },
  opencode: {
    command: ["opencode"],
    status: "yes",
    statusSince: "2.2.0",
    modelArgs: ["--model", "{model}"],
    effortArgs: [],
    listModels: { command: ["opencode", "models"], format: "lines" },
  },
};

const ALIASES = {
  "cursor-agent": "cursor",
  "claude-code": "claude",
  "codex-cli": "codex",
  "grok-build": "grok",
  "grok-build-cli": "grok",
  "oh-my-pi": "omp",
  "open-code": "opencode",
};

const VALID_FORMATS = new Set([
  "cursor-table",
  "provider-table",
  "grok-list",
  "lines",
  "omp-json",
  "json-selectors",
  "json-fields",
  "first-column",
]);

function cloneBuiltin(b) {
  return {
    command: [...b.command],
    modelArgs: [...b.modelArgs],
    effortArgs: [...b.effortArgs],
    flags: [...(b.flags ?? [])],
    status: b.status ?? "unknown",
    statusSince: b.statusSince ?? null,
    listModels: b.listModels ? { ...b.listModels, command: [...b.listModels.command] } : null,
  };
}

function isNonEmptyStringArray(v) {
  return Array.isArray(v) && v.length > 0 && v.every((s) => typeof s === "string" && s.trim().length > 0);
}

function isStringArray(v) {
  return Array.isArray(v) && v.every((s) => typeof s === "string");
}

function expandPlaceholders(str, model, effort) {
  let out = str;
  if (model != null) out = out.replaceAll("{model}", String(model));
  if (effort != null) out = out.replaceAll("{effort}", String(effort));
  return out;
}

function getAtPath(obj, dotPath) {
  if (!dotPath) return obj;
  const parts = dotPath.split(".");
  let cur = obj;
  for (const p of parts) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = cur[p];
  }
  return cur;
}

// Parsers
function parseCursorTable(stdout) {
  const models = [];
  for (const line of stdout.split("\n")) {
    if (!line.includes(" - ")) continue;
    const first = line.trim().split(/\s+/)[0];
    if (first) models.push(first);
  }
  return models;
}

function parseProviderTable(stdout) {
  const models = [];
  for (const line of stdout.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split(/\s+/);
    if (parts.length < 2) continue;
    // skip header row
    if (parts[0] === "provider" && parts[1] === "model") continue;
    const provider = parts[0];
    const model = parts[1];
    models.push(`${provider}/${model}`);
    models.push(model);
  }
  return models;
}

function parseGrokList(stdout) {
  const models = [];
  for (const line of stdout.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      let content = trimmed.slice(2).trim();
      if (content.endsWith(" (default)")) content = content.slice(0, -" (default)".length).trim();
      if (content) models.push(content);
    }
  }
  return models;
}

function parseLines(stdout) {
  return stdout
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}

function parseOmpJson(stdout) {
  const data = JSON.parse(stdout);
  const arr = data.models ?? data.data ?? [];
  if (!Array.isArray(arr)) throw new Error("omp-json: models is not an array");
  const models = [];
  for (const entry of arr) {
    if (!entry || typeof entry !== "object") continue;
    if (typeof entry.selector === "string" && entry.selector) models.push(entry.selector);
    if (typeof entry.id === "string" && entry.id) models.push(entry.id);
    if (typeof entry.provider === "string" && entry.provider && typeof entry.id === "string" && entry.id) {
      models.push(`${entry.provider}/${entry.id}`);
    }
  }
  return models;
}

function parseJsonSelectors(stdout, listModels) {
  const data = JSON.parse(stdout);
  const path = listModels.path ?? "models";
  const fields = listModels.fields ?? ["selector", "id"];
  const arr = getAtPath(data, path);
  if (!Array.isArray(arr)) throw new Error(`json-selectors: path "${path}" did not resolve to array`);
  const models = [];
  for (const entry of arr) {
    if (!entry || typeof entry !== "object") continue;
    for (const f of fields) {
      if (typeof entry[f] === "string" && entry[f]) models.push(entry[f]);
      else if (entry[f] != null && typeof entry[f] !== "string") {
        // allow non-string? convert to string?
        models.push(String(entry[f]));
      }
    }
  }
  return models;
}

function parseFirstColumn(stdout) {
  const models = [];
  for (const line of stdout.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split(/\s+/);
    models.push(parts[0]);
  }
  return models;
}

function parseByFormat(stdout, listModels) {
  const fmt = listModels.format;
  switch (fmt) {
    case "cursor-table":
      return parseCursorTable(stdout);
    case "provider-table":
      return parseProviderTable(stdout);
    case "grok-list":
      return parseGrokList(stdout);
    case "lines":
      return parseLines(stdout);
    case "omp-json":
      return parseOmpJson(stdout);
    case "json-selectors":
    case "json-fields":
      return parseJsonSelectors(stdout, listModels);
    case "first-column":
      return parseFirstColumn(stdout);
    default:
      throw new Error(`unknown format ${fmt}`);
  }
}

// Validation helper for a single agent config entry
function validateAgentEntry(name, cfg) {
  const errors = [];
  if (cfg == null || typeof cfg !== "object" || Array.isArray(cfg)) {
    errors.push(`agent ${name}: must be an object`);
    return { errors };
  }
  if ("extends" in cfg && cfg.extends != null) {
    if (typeof cfg.extends !== "string" || !cfg.extends.trim()) {
      errors.push(`agent ${name}: extends must be a canonical agent name`);
    } else if (!BUILTINS[cfg.extends]) {
      errors.push(`agent ${name}: extends unknown agent ${cfg.extends}`);
    }
  }
  if ("command" in cfg) {
    if (!isNonEmptyStringArray(cfg.command)) errors.push(`agent ${name}: command must be non-empty string array`);
  }
  if ("modelArgs" in cfg) {
    if (!isStringArray(cfg.modelArgs)) errors.push(`agent ${name}: modelArgs must be string array`);
  }
  if ("effortArgs" in cfg) {
    if (!isStringArray(cfg.effortArgs)) errors.push(`agent ${name}: effortArgs must be string array`);
  }
  if ("flags" in cfg) {
    if (typeof cfg.flags !== "string" && !isStringArray(cfg.flags)) {
      errors.push(`agent ${name}: flags must be a string or string array`);
    }
  }
  if ("status" in cfg && !["yes", "no", "unknown"].includes(cfg.status)) {
    errors.push(`agent ${name}: status must be yes, no or unknown`);
  }
  if ("listModels" in cfg) {
    const lm = cfg.listModels;
    if (lm !== null) {
      if (lm == null || typeof lm !== "object" || Array.isArray(lm)) {
        errors.push(`agent ${name}: listModels must be null or {command, format}`);
      } else {
        if (!isNonEmptyStringArray(lm.command)) errors.push(`agent ${name}: listModels.command must be non-empty string array`);
        if (typeof lm.format !== "string" || !VALID_FORMATS.has(lm.format)) {
          errors.push(`agent ${name}: listModels.format must be one of ${[...VALID_FORMATS].join(", ")}`);
        }
        if ("path" in lm && typeof lm.path !== "string") errors.push(`agent ${name}: listModels.path must be string`);
        if ("fields" in lm && (!Array.isArray(lm.fields) || lm.fields.some((f) => typeof f !== "string"))) {
          errors.push(`agent ${name}: listModels.fields must be string array`);
        }
      }
    }
  }
  // Check custom requires command
  const isBuiltinOrAlias = Boolean(BUILTINS[name] || ALIASES[name]);
  const canonicalForCheck = ALIASES[name] ?? name;
  const hasBase = Boolean(BUILTINS[canonicalForCheck] || cfg.extends);
  if (!hasBase && !("command" in cfg)) {
    errors.push(`agent ${name}: command is required for custom agent`);
  }
  if (isBuiltinOrAlias && "extends" in cfg) {
    errors.push(`agent ${name}: extends is only for custom agents`);
  }
  return { errors };
}

export function resolveAgentRegistry(config) {
  const agents = {};
  for (const [k, v] of Object.entries(BUILTINS)) agents[k] = cloneBuiltin(v);
  const aliases = { ...ALIASES };
  const allErrors = [];

  if (config?.agents != null && (typeof config.agents !== "object" || Array.isArray(config.agents))) {
    return { agents, aliases, error: "agents must be an object", errors: ["agents must be an object"] };
  }

  if (config?.agents) {
    for (const [rawName, cfg] of Object.entries(config.agents)) {
      const name = String(rawName);
      const validation = validateAgentEntry(name, cfg);
      if (validation.errors.length) {
        allErrors.push(...validation.errors);
        continue;
      }
      // Determine canonical target
      let canonical;
      if (aliases[name]) canonical = aliases[name];
      else if (BUILTINS[name]) canonical = name;
      else canonical = name;

      let base = null;
      if (cfg.extends) {
        base = cloneBuiltin(BUILTINS[cfg.extends]);
      } else if (agents[canonical]) {
        base = agents[canonical];
      }

      const def = {
        command: base ? [...base.command] : null,
        modelArgs: base ? [...base.modelArgs] : ["--model", "{model}"],
        effortArgs: base ? [...base.effortArgs] : [],
        flags: base ? [...(base.flags ?? [])] : [],
        status: base ? base.status : "unknown",
        statusSince: base ? base.statusSince : null,
        listModels: base ? (base.listModels ? { ...base.listModels, command: [...base.listModels.command] } : null) : null,
      };

      if ("command" in cfg) def.command = [...cfg.command];
      if ("status" in cfg) {
        def.status = cfg.status;
        def.statusSince = null;
      }
      if ("modelArgs" in cfg) def.modelArgs = [...cfg.modelArgs];
      if ("effortArgs" in cfg) def.effortArgs = [...cfg.effortArgs];
      if ("flags" in cfg) def.flags = typeof cfg.flags === "string" ? cfg.flags.split(/\s+/).filter(Boolean) : [...cfg.flags];
      if ("listModels" in cfg) {
        const lm = cfg.listModels;
        if (lm === null) def.listModels = null;
        else {
          const norm = { command: [...lm.command], format: lm.format };
          if ("path" in lm) norm.path = lm.path;
          if ("fields" in lm) norm.fields = [...lm.fields];
          def.listModels = norm;
        }
      }

      if (!def.command || def.command.length === 0) {
        allErrors.push(`agent ${name}: command is required`);
        continue;
      }

      agents[canonical] = def;
    }
  }

  const result = { agents, aliases };
  if (allErrors.length) {
    result.error = allErrors.join("; ");
    result.errors = [...allErrors];
  }
  return result;
}

export function resolveAgent(registry, name) {
  if (typeof name !== "string" || !name.trim()) return { error: `agent name must be non-empty string`, name };
  if (registry.agents[name]) {
    const def = registry.agents[name];
    return { name, canonical: name, alias: null, ...def };
  }
  const canonical = registry.aliases[name];
  if (canonical && registry.agents[canonical]) {
    const def = registry.agents[canonical];
    return { name, canonical, alias: name, ...def };
  }
  return { error: `unknown agent ${name}`, name };
}

export function buildAgentCommand(agent, model, effort, flags) {
  if (!agent || agent.error) return { error: agent?.error ?? "unknown agent", agent: agent?.name ?? null, model, args: [], command: [] };
  const expand = (s) => expandPlaceholders(s, model, effort);
  const expandedCommand = agent.command.map(expand);
  const expandedModelArgs = agent.modelArgs.map(expand);
  const expandedEffortArgs = effort != null && effort !== "" ? agent.effortArgs.map(expand) : [];
  const normalizeFlags = (value) => {
    if (typeof value === "string") return value.split(/\s+/).filter(Boolean);
    if (Array.isArray(value)) return value.filter((v) => v != null && String(v).trim() !== "").map(String);
    if (value != null) return String(value).split(/\s+/).filter(Boolean);
    return [];
  };
  const flagsArray = [...normalizeFlags(agent.flags), ...normalizeFlags(flags)];
  const command = [...expandedCommand, ...expandedModelArgs, ...expandedEffortArgs, ...flagsArray];
  const args = command.slice(1);
  return { agent: agent.name, model, args, command, status: agent.status ?? "unknown" };
}

export function listAgentModels(agent) {
  if (!agent) return { models: null, error: "no agent" };
  if (!agent.listModels) return { models: null };
  const lm = agent.listModels;
  let run;
  try {
    run = spawnSync(lm.command[0], lm.command.slice(1), { encoding: "utf8", timeout: 60000 });
  } catch (e) {
    return { models: null, error: e.message };
  }
  if (run.error) return { models: null, error: run.error.message };
  if (run.status !== 0) {
    // If command failed, consider no models with error
    return { models: null, error: `${lm.command.join(" ")} failed with status ${run.status}${run.stderr ? ": " + run.stderr.trim() : ""}` };
  }
  const stdout = run.stdout ?? "";
  try {
    const models = parseByFormat(stdout, lm);
    return { models };
  } catch (e) {
    return { models: null, error: e.message };
  }
}

export function modelIsListed(models, model) {
  if (models == null) return null;
  if (typeof model !== "string" || !model) return null;
  if (models.includes(model)) return true;
  const getId = (s) => (s.includes("/") ? s.split("/").slice(1).join("/") : s);
  const modelId = getId(model);
  // If model has slash, also check id-only
  if (model.includes("/") && models.includes(modelId)) return true;
  for (const entry of models) {
    if (typeof entry !== "string") continue;
    if (!entry.includes("/")) continue;
    const entryId = getId(entry);
    if (entryId === model) return true;
    if (entryId === modelId) return true;
  }
  return false;
}

export function validateAgentConfig(config) {
  const errors = [];
  if (!config || !config.agents) return { errors, valid: true };
  if (typeof config.agents !== "object" || Array.isArray(config.agents)) {
    errors.push("agents must be an object");
    return { errors, valid: false };
  }
  for (const [name, cfg] of Object.entries(config.agents)) {
    const v = validateAgentEntry(name, cfg);
    if (v.errors.length) errors.push(...v.errors);
  }
  return { errors, valid: errors.length === 0 };
}
