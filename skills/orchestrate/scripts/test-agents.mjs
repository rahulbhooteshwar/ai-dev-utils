#!/usr/bin/env node
// Tests the built-in agent adapters, aliases, config overrides, custom agents, and model-list parsers.
// Uses fake executables only. Prints nothing when every case passes.
import assert from "node:assert";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
	buildAgentCommand,
	listAgentModels,
	modelIsListed,
	resolveAgent,
	resolveAgentRegistry,
	validateAgentConfig,
} from "./agents.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "agent-adapters-"));
const failures = [];
const check = (name, fn) => {
	try {
		fn();
	} catch (error) {
		failures.push(`${name}: ${error.stack || error.message}`);
	}
};
const command = (config, name, model = "test-model", effort, flags) => {
	const registry = resolveAgentRegistry(config);
	assert.equal(registry.error, undefined);
	const agent = resolveAgent(registry, name);
	assert.equal(agent.error, undefined);
	return buildAgentCommand(agent, model, effort, flags);
};

try {
	check("built-in OMP", () => {
		assert.deepEqual(command({}, "omp", "provider/model", "high").command, [
			"omp",
			"--model",
			"provider/model",
			"--thinking",
			"high",
		]);
	});
	check("built-in OpenCode", () => {
		assert.deepEqual(command({}, "opencode", "provider/model").command, [
			"opencode",
			"--model",
			"provider/model",
		]);
	});
	check("built-in Claude Code", () => {
		assert.deepEqual(command({}, "claude", "claude-opus-5-5-medium", "high").command, [
			"claude",
			"--model",
			"claude-opus-5-5-medium",
			"--effort",
			"high",
		]);
	});
	check("built-in Codex", () => {
		assert.deepEqual(command({}, "codex", "gpt-5.3-codex", "high").command, [
			"codex",
			"--model",
			"gpt-5.3-codex",
			"-c",
			"model_reasoning_effort=high",
		]);
	});
	check("built-in Cursor", () => {
		assert.deepEqual(command({}, "cursor", "gpt-5.3-codex").command, [
			"cursor-agent",
			"--model",
			"gpt-5.3-codex",
		]);
	});
	check("built-in Grok", () => {
		assert.deepEqual(command({}, "grok", "grok-4.7", "high").command, [
			"grok",
			"--model",
			"grok-4.7",
			"--effort",
			"high",
		]);
	});
	check("aliases", () => {
		for (const [alias, canonical] of Object.entries({
			"cursor-agent": "cursor",
			"claude-code": "claude",
			"codex-cli": "codex",
			"grok-build": "grok",
			"grok-build-cli": "grok",
			"oh-my-pi": "omp",
			"open-code": "opencode",
		})) {
			const registry = resolveAgentRegistry({});
			const agent = resolveAgent(registry, alias);
			assert.equal(agent.error, undefined);
			assert.equal(agent.canonical, canonical);
			assert.equal(agent.alias, alias);
		}
	});
	check("custom agent with extends", () => {
		const config = {
			agents: {
				"my-omp": {
					extends: "omp",
					modelArgs: ["--model", "{model}"],
					effortArgs: ["--thinking", "{effort}"],
					flags: ["--no-session", "--offline"],
				},
			},
		};
		const built = command(config, "my-omp", "provider/model", "medium");
		assert.deepEqual(built.command, [
			"omp",
			"--model",
			"provider/model",
			"--thinking",
			"medium",
			"--no-session",
			"--offline",
		]);
	});
	check("built-in override", () => {
		const built = command(
			{ agents: { omp: { command: ["omp", "--profile", "work"], flags: ["--offline"] } } },
			"omp",
			"provider/model",
		);
		assert.deepEqual(built.command, [
			"omp",
			"--profile",
			"work",
			"--model",
			"provider/model",
			"--offline",
		]);
	});
	check("custom flags and effort", () => {
		const config = {
			agents: {
				custom: {
					command: ["my-agent", "--serve"],
					modelArgs: ["-m", "{model}"],
					effortArgs: ["--effort={effort}"],
					flags: "--quiet --verbose",
				},
			},
		};
		assert.deepEqual(command(config, "custom", "some/model", "high", ["--extra"]).command, [
			"my-agent",
			"--serve",
			"-m",
			"some/model",
			"--effort=high",
			"--quiet",
			"--verbose",
			"--extra",
		]);
	});
	check("status reporting", () => {
		const status = (config, name) => command(config, name).status;
		assert.deepEqual(
			["claude", "codex", "grok", "pi", "opencode", "cursor", "agy", "omp"].map((n) => status({}, n)),
			["yes", "yes", "yes", "yes", "yes", "no", "unknown", "unknown"],
		);
		assert.equal(status({}, "cursor-agent"), "no");
		assert.equal(status({ agents: { mine: { command: ["mine"] } } }, "mine"), "unknown");
		assert.equal(status({ agents: { mine: { extends: "claude" } } }, "mine"), "yes");
		assert.equal(status({ agents: { cursor: { status: "yes" } } }, "cursor"), "yes");
		assert.equal(validateAgentConfig({ agents: { mine: { command: ["mine"], status: "maybe" } } }).valid, false);
	});
	check("invalid custom agent", () => {
		const result = validateAgentConfig({ agents: { broken: { modelArgs: ["--model", "{model}"] } } });
		assert.equal(result.valid, false);
		assert.match(result.errors.join("\n"), /command is required/);
	});
	check("invalid agents object", () => {
		const registry = resolveAgentRegistry({ agents: [] });
		assert.match(registry.error, /agents must be an object/);
	});
	check("unknown agent", () => {
		const registry = resolveAgentRegistry({});
		assert.match(resolveAgent(registry, "does-not-exist").error, /unknown agent/);
	});
	check("model list absent", () => {
		const registry = resolveAgentRegistry({});
		const agent = resolveAgent(registry, "claude");
		assert.equal(listAgentModels(agent).models, null);
		assert.equal(modelIsListed(null, "anything"), null);
	});
	check("model matching", () => {
		assert.equal(modelIsListed(["provider/model", "other"], "provider/model"), true);
		assert.equal(modelIsListed(["provider/model"], "model"), true);
		assert.equal(modelIsListed(["model"], "provider/model"), true);
		assert.equal(modelIsListed(["provider/model"], "provider/missing"), false);
	});

	const bin = path.join(tmp, "bin");
	fs.mkdirSync(bin);
	const writeFake = (name, body) => {
		const file = path.join(bin, name);
		fs.writeFileSync(file, `#!/usr/bin/env node\n${body}\n`);
		fs.chmodSync(file, 0o755);
	};
	writeFake(
		"fake-cursor",
		`console.log("Available models\\n\\nmodel-a - Model A\\nmodel-b - Model B");`,
	);
	writeFake(
		"fake-provider",
		`console.log("provider model\\nprovider-a small-model\\nprovider-b large-model");`,
	);
	writeFake(
		"fake-grok",
		`console.log("Available models:\\n  - grok-one\\n  * grok-two (default)");`,
	);
	writeFake("fake-lines", `console.log("alpha/one\\nbeta/two\\n");`);
	writeFake(
		"fake-omp",
		`console.log(JSON.stringify({models:[{provider:"provider",id:"model",selector:"provider/model"},{provider:"provider",id:"other-model",selector:"provider/other-model"}]}));`,
	);
	writeFake(
		"fake-json-selectors",
		`console.log(JSON.stringify({data:{models:[{name:"one",provider:"p"},{name:"two",provider:"q"}]}}));`,
	);
	writeFake(
		"fake-json-fields",
		`console.log(JSON.stringify({items:[{id:"a",selector:"x/a"},{id:"b",selector:"y/b"}]}));`,
	);
	const oldPath = process.env.PATH;
	process.env.PATH = `${bin}${path.delimiter}${oldPath}`;
	check("cursor-table parser", () => {
		const agent = { listModels: { command: ["fake-cursor"], format: "cursor-table" } };
		assert.deepEqual(listAgentModels(agent).models, ["model-a", "model-b"]);
	});
	check("provider-table parser", () => {
		const agent = { listModels: { command: ["fake-provider"], format: "provider-table" } };
		assert.deepEqual(listAgentModels(agent).models, [
			"provider-a/small-model",
			"small-model",
			"provider-b/large-model",
			"large-model",
		]);
	});
	check("grok-list parser", () => {
		const agent = { listModels: { command: ["fake-grok"], format: "grok-list" } };
		assert.deepEqual(listAgentModels(agent).models, ["grok-one", "grok-two"]);
	});
	check("lines parser", () => {
		const agent = { listModels: { command: ["fake-lines"], format: "lines" } };
		assert.deepEqual(listAgentModels(agent).models, ["alpha/one", "beta/two"]);
	});
	check("omp-json parser", () => {
		const agent = { listModels: { command: ["fake-omp"], format: "omp-json" } };
		assert.deepEqual(listAgentModels(agent).models, [
			"provider/model",
			"model",
			"provider/model",
			"provider/other-model",
			"other-model",
			"provider/other-model",
		]);
	});
	check("json-selectors parser", () => {
		const agent = {
			listModels: {
				command: ["fake-json-selectors"],
				format: "json-selectors",
				path: "data.models",
				fields: ["name", "provider"],
			},
		};
		assert.deepEqual(listAgentModels(agent).models, ["one", "p", "two", "q"]);
	});
	check("json-fields parser", () => {
		const agent = {
			listModels: { command: ["fake-json-fields"], format: "json-fields", path: "items", fields: ["selector", "id"] },
		};
		assert.deepEqual(listAgentModels(agent).models, ["x/a", "a", "y/b", "b"]);
	});
	check("failed list command", () => {
		const agent = { listModels: { command: ["missing-fake-cli"], format: "lines" } };
		const listed = listAgentModels(agent);
		assert.equal(listed.models, null);
		assert.match(listed.error, /failed|not found|ENOENT/);
	});
	process.env.PATH = oldPath;

	check("roles.mjs uses configured custom adapter", () => {
		const config = path.join(tmp, "config.json");
		fs.writeFileSync(
			config,
			JSON.stringify({
				agents: {
					"my-agent": {
						command: ["fake-lines", "serve"],
						modelArgs: ["--model", "{model}"],
						effortArgs: [],
						listModels: { command: ["fake-lines"], format: "lines" },
					},
				},
				roles: {
					implementer: { agent: "my-agent", model: "alpha/one" },
					verifier: { agent: "my-agent", model: "beta/two" },
					reviewer: { agent: "my-agent", model: "gamma/three" },
				},
				orchestratorModels: ["orchestrator/model"],
			}),
		);
		const run = spawnSync(process.execPath, [path.join(here, "roles.mjs"), "show", "implementer", "--config", config], {
			encoding: "utf8",
			env: { ...process.env, PATH: `${bin}${path.delimiter}${oldPath}` },
		});
		assert.equal(run.status, 0, run.stdout + run.stderr);
		const output = JSON.parse(run.stdout);
		assert.deepEqual(output.command, ["fake-lines", "serve", "--model", "alpha/one"]);
	});
} finally {
	fs.rmSync(tmp, { recursive: true, force: true });
}

if (failures.length) {
	console.error(failures.join("\n\n"));
	process.exit(1);
}