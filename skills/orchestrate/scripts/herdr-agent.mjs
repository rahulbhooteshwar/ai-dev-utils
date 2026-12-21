#!/usr/bin/env node
// Runs one executor agent in a visible Herdr pane through herdr-app (panes) and hc (agent I/O).
// No dependencies.
//
//   herdr-agent.mjs launch --name <attempt> --cwd <dir> --prompt-file <file> [--pane <pane-id>] -- <agent argv...>
//     Opens a Herdr terminal, labels it with the attempt, sends the prompt from the file, and prints JSON
//     {attempt, pane, terminal, promptSent}. The terminal stays open for inspection.
//   herdr-agent.mjs wait --terminal <id> [--timeout <seconds>]
//     Waits once for the agent turn and prints the hc wait JSON.
//   herdr-agent.mjs read --terminal <id> [--lines <n>]
//     Prints the terminal's recent screen and history.
//   herdr-agent.mjs status --terminal <id>
//     Prints the terminal's hc JSON state.
//   herdr-agent.mjs close --terminal <id> [--pane <pane-id>]
//     Closes the pane this run created, or kills the terminal when the pane is already gone.
import { spawnSync } from "node:child_process";
import fs from "node:fs";

const args = process.argv.slice(2);
const command = args.shift();
const value = (name) => {
	const index = args.indexOf(name);
	if (index < 0 || index + 1 >= args.length) return null;
	return args[index + 1];
};
const fail = (message) => {
	console.error(message);
	process.exit(2);
};
const run = (bin, argv, options = {}) => {
	const result = spawnSync(bin, argv, { encoding: "utf8", ...options });
	if (result.error) fail(`${bin}: ${result.error.message}`);
	return result;
};
const jsonResult = (bin, argv) => {
	const result = run(bin, argv);
	if (result.status !== 0) fail(`${bin} ${argv.join(" ")} failed: ${(result.stderr || result.stdout).trim()}`);
	try {
		return JSON.parse(result.stdout);
	} catch {
		fail(`${bin} ${argv.join(" ")} did not print JSON: ${result.stdout.trim()}`);
	}
};
const needed = (name) => {
	const result = value(name);
	if (!result) fail(`${command}: ${name} is required`);
	return result;
};

if (command === "launch") {
	const separator = args.indexOf("--");
	if (separator < 0) fail("launch: -- <agent argv...> is required");
	const name = needed("--name");
	const cwd = needed("--cwd");
	const promptFile = needed("--prompt-file");
	const pane = value("--pane");
	const agentArgv = args.slice(separator + 1);
	if (!agentArgv.length) fail("launch: agent argv is empty");
	if (!fs.existsSync(promptFile)) fail(`launch: prompt file not found: ${promptFile}`);
	const prompt = fs.readFileSync(promptFile, "utf8");
	if (pane) {
		const focused = run("herdr-app", ["do", "pane.focus", "--pane", pane]);
		if (focused.status !== 0) fail(`herdr-app do pane.focus --pane ${pane} failed: ${(focused.stderr || focused.stdout).trim()}`);
	}
	const openArgs = ["do", "terminal.open", "--folder", cwd, "--place", "right", "--name", name, "--argv", JSON.stringify(agentArgv)];
	const opened = jsonResult("herdr-app", openArgs);
	if (!opened.terminal || !opened.pane) fail(`launch: terminal.open returned no terminal/pane: ${JSON.stringify(opened)}`);
	const labeled = jsonResult("hc", ["label", opened.terminal, `attempt=${name}`]);
	const sent = run("hc", ["send", opened.terminal, prompt, "--json"]);
	if (sent.status !== 0) {
		console.log(JSON.stringify({ attempt: name, pane: opened.pane, terminal: opened.terminal, promptSent: false, label: labeled, error: (sent.stderr || sent.stdout).trim() }, null, 2));
		process.exit(1);
	}
	let promptResult;
	try {
		promptResult = JSON.parse(sent.stdout);
	} catch {
		promptResult = sent.stdout.trim();
	}
	console.log(JSON.stringify({ attempt: name, pane: opened.pane, terminal: opened.terminal, promptSent: true, prompt: promptResult }, null, 2));
} else if (command === "wait") {
	const terminal = needed("--terminal");
	const timeout = value("--timeout") ?? "7200";
	const waited = run("hc", ["wait", terminal, "--timeout", timeout, "--json"]);
	process.stdout.write(waited.stdout);
	if (waited.stderr) process.stderr.write(waited.stderr);
	process.exit(waited.status ?? 1);
} else if (command === "read") {
	const terminal = needed("--terminal");
	const lines = value("--lines") ?? "200";
	const read = run("hc", ["read", terminal, "--lines", lines]);
	process.stdout.write(read.stdout);
	if (read.stderr) process.stderr.write(read.stderr);
	process.exit(read.status ?? 1);
} else if (command === "status") {
	const terminal = needed("--terminal");
	const status = run("hc", ["get", terminal, "--json"]);
	process.stdout.write(status.stdout);
	if (status.stderr) process.stderr.write(status.stderr);
	process.exit(status.status ?? 1);
} else if (command === "close") {
	const terminal = needed("--terminal");
	const pane = value("--pane");
	if (pane) {
		const closed = run("herdr-app", ["do", "pane.close", "--pane", pane]);
		let paneClosed = closed.status === 0;
		if (paneClosed) {
			try {
				paneClosed = JSON.parse(closed.stdout).ok === true;
			} catch {
				paneClosed = false;
			}
		}
		if (paneClosed) {
			process.stdout.write(closed.stdout);
			run("hc", ["rm", terminal]);
			process.exit(0);
		}
	}
	const killed = run("hc", ["kill", terminal, "--json"]);
	process.stdout.write(killed.stdout);
	if (killed.stderr) process.stderr.write(killed.stderr);
	process.exit(killed.status ?? 1);
} else {
	fail("Usage: herdr-agent.mjs launch|wait|read|status|close ...");
}