#!/usr/bin/env node
// Reads the roles this skill needs (roles.json) and the user's local config, which binds each role to an agent
// adapter and a model. Built-in adapters are listed in config.md; a config
// may override them or add custom agents. No dependencies.
//
//   roles.mjs --check [--config <file>] [--orchestrator <model>]
//                                             prints each role's binding, checks that hc, herdr-app and each agent
//                                             CLI are on PATH and that each model is listed by its CLI ("model not
//                                             checked" when the CLI can't list); for list roles, picks the first
//                                             candidate that doesn't match --orchestrator (ignoring provider prefixes
//                                             and effort/version suffixes) and fails if --orchestrator is missing or
//                                             no candidate qualifies; prints the bindings fingerprint when it passes,
//                                             then the config's facts and preferences; exits 1 on any problem
//   roles.mjs show <role> [--config <file>] [--orchestrator <model>]
//                                             prints the role's binding as JSON, with command: the full argv
//                                             including the executable, and args: the argv after the executable
//   roles.mjs list <role> [--config <file>] [--orchestrator <model>]
//                                             prints the role's candidates as JSON, following fallback when the role
//                                             is unbound; drops candidates that match --orchestrator and keeps the
//                                             first per model family; exits 1 when unbound or none qualify
//
// The config is --config, else $ORCHESTRATE_CONFIG, else ~/.config/orchestrate/config.json.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildAgentCommand, listAgentModels, modelIsListed, resolveAgent, resolveAgentRegistry, validateAgentConfig } from "./agents.mjs";

const FINGERPRINT_LENGTH = 8;
const USAGE = "Usage: roles.mjs --check | show <role> | list <role> [--config <file>] [--orchestrator <model>]";
const args = process.argv.slice(2);
const positional = [];
let configArg = null;
let orchestrator = null;
for (let i = 0; i < args.length; i += 1) {
	if (args[i] === "--config") {
		configArg = args[++i];
		if (!configArg) {
			console.error(USAGE);
			process.exit(2);
		}
	} else if (args[i] === "--orchestrator") {
		orchestrator = args[++i];
		if (!orchestrator) {
			console.error(USAGE);
			process.exit(2);
		}
	} else {
		positional.push(args[i]);
	}
}
const configPath = configArg || process.env.ORCHESTRATE_CONFIG || path.join(os.homedir(), ".config/orchestrate/config.json");
const [command, roleName] = positional;
const roles = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../roles.json"), "utf8")).roles;
const takesRole = command === "show" || command === "list";
if ((command !== "--check" && !takesRole) || (takesRole && !roleName)) {
	console.error(USAGE);
	process.exit(2);
}
if (takesRole && !roles.some((r) => r.name === roleName)) {
	console.error(roleName + ": not a role in roles.json");
	process.exit(2);
}
if (!fs.existsSync(configPath)) {
	console.log("no config at " + configPath + "; config.md says how to write one");
	process.exit(1);
}
let config;
try {
	config = JSON.parse(fs.readFileSync(configPath, "utf8"));
} catch {
	console.log(configPath + " is not valid JSON");
	process.exit(1);
}
const agentValidation = validateAgentConfig(config);
if (!agentValidation.valid) {
	console.log(agentValidation.errors.join("\n"));
	process.exit(1);
}
const registry = resolveAgentRegistry(config);
if (registry.error) {
	console.log(registry.error);
	process.exit(1);
}
const resolve = (name) => resolveAgent(registry, name);
const isRealBinding = (entry) => Boolean(entry?.model && !/^<.*>$/.test(entry.model));
const GENERIC_ORCHESTRATORS = new Set(["auto", "inherit", "inherit-parent", "default"]);
const normalizeModel = (model) => {
	const base = model.trim().toLowerCase().replace(/^[^/]+\//, "").replace(/\[.*\]$/, "");
	return base
		.replace(/[^a-z0-9]+/g, "-")
		.split("-")
		.filter(Boolean)
		.filter((t) => !/^(low|medium|high|xhigh|max|fast|thinking|preview|free|default|\d+[km]?|\d+b)$/.test(t))
		.join("-");
};
const sameModel = (candidateModel, orchestratorModel) => {
	const a = normalizeModel(candidateModel);
	const b = normalizeModel(orchestratorModel);
	if (!a || !b) return false;
	return a === b || `-${a}-`.includes(`-${b}-`) || `-${b}-`.includes(`-${a}-`);
};
if (orchestrator && (GENERIC_ORCHESTRATORS.has(orchestrator.trim().toLowerCase()) || !normalizeModel(orchestrator))) {
	console.log("--orchestrator must be an explicit model name, not " + orchestrator);
	process.exit(1);
}
const resolveOwn = (own, distinct) => {
	if (Array.isArray(own)) {
		const candidates = own.filter(isRealBinding);
		if (!candidates.length) return null;
		if (!orchestrator) return { error: "list binding requires --orchestrator <model>", candidates };
		const skipped = [];
		for (const candidate of candidates) {
			if (sameModel(candidate.model, orchestrator)) {
				skipped.push(candidate);
				continue;
			}
			return { ...candidate, from: null, skipped, candidates };
		}
		return { error: "no binding differs from orchestrator " + orchestrator, skipped, candidates };
	}
	if (isRealBinding(own)) {
		if (distinct && orchestrator && sameModel(own.model, orchestrator)) {
			return { error: "matches orchestrator " + orchestrator, skipped: [own], candidates: [own] };
		}
		return { ...own, from: null, skipped: [], candidates: [own] };
	}
	return null;
};
const bound = (name) => {
	const role = roles.find((r) => r.name === name);
	const own = resolveOwn(config.roles?.[name], Boolean(role?.distinctFromOrchestrator));
	if (own) return own;
	const fallback = role?.fallback;
	if (!fallback) return null;
	const b = bound(fallback);
	return b && { ...b, from: fallback };
};
const candidatesOf = (name) => {
	const own = config.roles?.[name];
	const ownCandidates = (Array.isArray(own) ? own : [own]).filter(isRealBinding);
	if (ownCandidates.length) return ownCandidates;
	const fallback = roles.find((r) => r.name === name)?.fallback;
	return fallback ? candidatesOf(fallback) : [];
};
const commandFor = (binding) => {
	const agent = resolve(binding.agent);
	if (agent.error) return { error: agent.error, agent: binding.agent, model: binding.model, args: [], command: [] };
	return buildAgentCommand(agent, binding.model, binding.effort, binding.flags);
};
// Identifies the bindings a run dispatches with, so a confirmation can tell when one changed. Call it only when
// every role is bound, which --check guarantees before it prints the fingerprint.
const bindingFingerprint = () => {
	const entries = roles.map((role) => {
		const binding = bound(role.name);
		const command = commandFor(binding);
		return [role.name, binding.agent, binding.model, command.command];
	});
	return createHash("sha256").update(JSON.stringify(entries)).digest("hex").slice(0, FINGERPRINT_LENGTH);
};

if (command === "show") {
	const b = bound(roleName);
	if (!b) {
		console.log(roleName + ": unbound");
		process.exit(1);
	}
	if (b.error) {
		console.log(roleName + ": " + b.error + (b.from ? " (from " + b.from + ")" : ""));
		process.exit(1);
	}
	const { skipped: _skipped, candidates: _candidates, ...shown } = b;
	const built = commandFor(b);
	if (built.error) {
		console.log(roleName + ": " + built.error);
		process.exit(1);
	}
	console.log(JSON.stringify({ role: roleName, ...shown, args: built.args, command: built.command, status: built.status, facts: config.facts ?? [] }, null, 2));
	process.exit(0);
}

if (command === "list") {
	const candidates = candidatesOf(roleName);
	if (!candidates.length) {
		console.log(roleName + ": unbound");
		process.exit(1);
	}
	const differing = orchestrator ? candidates.filter((c) => !sameModel(c.model, orchestrator)) : candidates;
	const seenModels = new Set();
	const distinct = differing.filter((c) => {
		const key = normalizeModel(c.model);
		if (seenModels.has(key)) return false;
		seenModels.add(key);
		return true;
	});
	if (!distinct.length) {
		console.log(roleName + ": no binding differs from orchestrator " + orchestrator);
		process.exit(1);
	}
	const listed = distinct.map((c) => {
		const built = commandFor(c);
		if (built.error) return { agent: c.agent, model: c.model, error: built.error };
		return { agent: c.agent, model: c.model, args: built.args, command: built.command, status: built.status };
	});
	const failedCandidate = listed.find((c) => c.error);
	if (failedCandidate) {
		console.log(roleName + ": " + failedCandidate.agent + ": " + failedCandidate.error);
		process.exit(1);
	}
	console.log(JSON.stringify({ role: roleName, candidates: listed, facts: config.facts ?? [] }, null, 2));
	process.exit(0);
}

let failed = false;
const say = (line, problem = false) => {
	console.log(line);
	failed ||= problem;
};
for (const name of Object.keys(config.roles ?? {})) if (!roles.some((r) => r.name === name)) say(name + ": not a role in roles.json", true);
const listings = new Map();
const modelsFor = (agentName) => {
	if (listings.has(agentName)) return listings.get(agentName);
	const agent = resolve(agentName);
	if (agent.error) {
		listings.set(agentName, { models: null, error: agent.error });
		return listings.get(agentName);
	}
	const listed = listAgentModels(agent);
	listings.set(agentName, listed);
	return listed;
};
const onPath = (bin) => spawnSync("sh", ["-c", 'command -v "$0"', bin]).status === 0;
const checkCandidate = (roleLabel, candidate, suffix = "", silentOk = false) => {
	const agent = resolve(candidate.agent);
	if (agent.error) {
		say(`${roleLabel}: ${candidate.agent}: ${agent.error}`, true);
		return;
	}
	const built = commandFor(candidate);
	// Keep the role label stable and readable: the agent kind, model and native flags. The full executable
	// is in the command array for launching.
	const binding = roleLabel + ": " + candidate.agent + " " + built.args.join(" ") + suffix;
	if (!onPath(agent.command[0])) {
		say(binding + ": " + agent.command[0] + " is not on PATH", true);
		return;
	}
	const listed = modelsFor(candidate.agent);
	if (listed.error && listed.models == null) {
		// A CLI that cannot list models, or whose list command cannot run here, is "model not checked",
		// not a role-binding failure.
		if (!silentOk) say(binding + ": model not checked");
		return;
	}
	const known = modelIsListed(listed.models, candidate.model);
	if (known === false) say(binding + ": " + agent.listModels.command.join(" ") + " does not list " + candidate.model, true);
	else if (!silentOk) say(binding + (known ? "" : ": model not checked"));
};
for (const role of roles) {
	const b = bound(role.name);
	if (!b) {
		say(role.name + ": UNBOUND, " + (role.required ? "required" : "falls back to " + role.fallback + ", which is unbound"), true);
		continue;
	}
	if (b.error) {
		say(role.name + ": " + b.error + (b.from ? " (from " + b.from + ")" : ""), true);
		for (const candidate of b.candidates ?? []) checkCandidate(role.name, candidate, " (candidate)", true);
		continue;
	}
	for (const skipped of b.skipped ?? []) {
		say(role.name + ": skipped " + skipped.model + " (same model as orchestrator)");
	}
	checkCandidate(role.name, b, b.from ? " (from " + b.from + ")" : "");
	for (const candidate of b.candidates ?? []) {
		if (candidate.agent === b.agent && candidate.model === b.model) continue;
		checkCandidate(role.name, candidate, " (skipped candidate)", true);
	}
}
// Herdr knows a turn ended only from the agent's own status reports, so name the bound agents that may not send any.
const statusNoted = new Set();
for (const role of roles) {
	for (const candidate of bound(role.name)?.candidates ?? []) {
		const agent = resolve(candidate.agent);
		if (agent.error || agent.status === "yes" || statusNoted.has(agent.canonical)) continue;
		statusNoted.add(agent.canonical);
		say(`${candidate.agent}: ${agent.status === "no" ? "reports no" : "may not report"} status to Herdr; waits use the done file`);
	}
}
if (orchestrator) {
	const configModels = Object.values(config.roles ?? {})
		.flatMap((v) => (Array.isArray(v) ? v : [v]))
		.filter(isRealBinding)
		.map((v) => v.model);
	const listedModels = [...listings.values()].flatMap((entry) => entry.models ?? []);
	const known = [...configModels, ...listedModels, ...(config.orchestratorModels ?? [])];
	if (known.length && !known.some((m) => sameModel(m, orchestrator))) {
		say("--orchestrator " + orchestrator + ": matches no model in config or CLI listings", true);
	}
}
const version = (bin) => {
	const run = spawnSync(bin, ["--version"], { encoding: "utf8", timeout: 10000 });
	return run.status === 0 ? run.stdout.trim().split("\n")[0] : null;
};
const hcVersion = onPath("hc") ? version("hc") : null;
// herdr-app documents no --version flag, so only its presence on PATH is required.
const appVersion = onPath("herdr-app") ? version("herdr-app") ?? "herdr-app" : null;
if (!hcVersion) say("herdr: hc is not on PATH or did not report a version", true);
else if (!appVersion) say("herdr: herdr-app is not on PATH", true);
else say(`herdr: ${hcVersion}, ${appVersion}`);
if (!failed) console.log("bindings: " + bindingFingerprint());
for (const fact of config.facts ?? []) console.log("fact: " + fact);
for (const preference of config.preferences ?? []) console.log("preference: " + preference);
process.exit(failed ? 1 : 0);