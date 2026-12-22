#!/usr/bin/env node
// Runs one executor agent in a visible Herdr pane through herdr-app (panes) and hc (agent I/O).
// No dependencies.
//
//   herdr-agent.mjs launch --name <attempt> --cwd <dir> --prompt-file <file> [--status yes|no|unknown]
//                          [--title <pane title>] [--pane <pane-id>] [--ready-timeout <s>] [--no-shell]
//                          -- <agent argv...>
//     Opens a Herdr terminal running the agent through your interactive $SHELL, so it sees the same environment
//     (API keys from ~/.zshrc, for example) as a tab you open by hand, labels it with the attempt, and names the pane
//     --title (default: the attempt name). Waits until the agent is ready: its first status
//     report (OSC 7501), or, for an agent that doesn't report status, a screen that stops changing. Stops without
//     sending when the agent is blocked, exits, or shows a trust or sign-in dialog. Then sends the prompt and
//     checks that the turn started. Prints JSON {attempt, pane, terminal, ready, promptSent, started}; exits 1
//     when the prompt was not sent. The terminal stays open for inspection.
//   herdr-agent.mjs wait --terminal <id> [--done-file <file>] [--timeout <seconds>]
//     Waits once for the agent's turn to end. An agent that reports status is waited on with hc wait. One that
//     doesn't is watched until --done-file exists, the program exits, or the timeout passes. Prints JSON.
//   herdr-agent.mjs read --terminal <id> [--lines <n>]
//     Prints the terminal's recent screen and history.
//   herdr-agent.mjs status --terminal <id>
//     Prints the terminal's hc JSON state.
//   herdr-agent.mjs close --terminal <id> [--pane <pane-id>]
//     Closes the pane this run created, or kills the terminal when the pane is already gone.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";

const args = process.argv.slice(2);
const command = args.shift();
const separator = args.indexOf("--");
const own = separator < 0 ? args : args.slice(0, separator);
const value = (name) => {
	const index = own.indexOf(name);
	if (index < 0 || index + 1 >= own.length) return null;
	return own[index + 1];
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
const seconds = (name, fallback) => {
	const raw = value(name);
	if (raw == null) return fallback;
	const n = Number(raw);
	if (!Number.isFinite(n) || n < 0) fail(`${command}: ${name} must be a number of seconds`);
	return n;
};
// Tests shorten the polling interval and the quiet periods through these variables.
const POLL_MS = Number(process.env.HERDR_AGENT_POLL_MS) || 500;
const QUIET_MS = Number(process.env.HERDR_AGENT_QUIET_MS) || 3000;
const GRACE_MS = Number(process.env.HERDR_AGENT_GRACE_MS) || 10000;
const START_MS = Number(process.env.HERDR_AGENT_START_MS) || 30000;
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const now = () => Date.now();

// The terminal's state from hc get. Herdr stores whatever the program reported through OSC 7501 and never infers
// status from the screen, so `reported` is false for a program that doesn't speak the protocol.
const terminalState = (terminal) => {
	const result = run("hc", ["get", terminal, "--json"]);
	if (result.status !== 0) return { error: (result.stderr || result.stdout).trim() };
	let record;
	try {
		record = JSON.parse(result.stdout);
	} catch {
		return { error: `hc get did not print JSON: ${result.stdout.trim()}` };
	}
	const raw = record.status;
	const status = typeof raw === "string" ? raw : raw?.state ?? raw?.status ?? null;
	return {
		status,
		reported: Boolean(record.reported ?? status),
		finished: record.state === "finished",
		turn: record.turn ?? null,
		record,
	};
};
const screen = (terminal, lines = 0) => {
	const result = run("hc", ["read", terminal, "--lines", String(lines)]);
	return result.status === 0 ? result.stdout : "";
};
const lastLines = (text, n = 15) => text.trimEnd().split("\n").slice(-n).join("\n");
// A first-run dialog that pressing Enter would answer. The pasted prompt must never be the answer.
const DIALOG = /trust (this|the) (folder|directory|workspace)|do you trust|trust the files|sign in|log ?in to|authenticate|press enter to continue|select an? (option|theme)/i;

if (command === "launch") {
	if (separator < 0) fail("launch: -- <agent argv...> is required");
	const name = needed("--name");
	const cwd = needed("--cwd");
	const promptFile = needed("--prompt-file");
	const pane = value("--pane");
	const statusSupport = value("--status") ?? "unknown";
	if (!["yes", "no", "unknown"].includes(statusSupport)) fail("launch: --status must be yes, no or unknown");
	const readyTimeout = seconds("--ready-timeout", 90) * 1000;
	const agentArgv = args.slice(separator + 1);
	if (!agentArgv.length) fail("launch: agent argv is empty");
	if (!fs.existsSync(promptFile)) fail(`launch: prompt file not found: ${promptFile}`);
	const prompt = fs.readFileSync(promptFile, "utf8");
	if (pane) {
		const focused = run("herdr-app", ["do", "pane.focus", "--pane", pane]);
		if (focused.status !== 0) fail(`herdr-app do pane.focus --pane ${pane} failed: ${(focused.stderr || focused.stdout).trim()}`);
	}
	// Herdr runs an explicit argv with the core's environment, which holds only login-shell exports (.zprofile),
	// not what an interactive shell adds (.zshrc, .bashrc), such as API keys. A tab opened by hand runs the
	// interactive shell, so start the agent through it too: `$SHELL -i -c 'exec "$@"'` puts the agent in the
	// shell's place with that environment. --no-shell launches the argv as given.
	// Agents' command tools often drop SHELL, so fall back to the account's login shell from the user database.
	let shell = process.env.SHELL;
	if (!shell) {
		try {
			shell = os.userInfo().shell || null;
		} catch {
			shell = null;
		}
	}
	const viaShell = !own.includes("--no-shell") && process.platform !== "win32" && shell;
	const fish = viaShell && /(^|\/)fish$/.test(shell);
	const launchArgv = viaShell ? [shell, "-i", "-c", fish ? "exec $argv" : 'exec "$@"', ...(fish ? [] : ["herdr-agent"]), ...agentArgv] : agentArgv;
	const openArgs = ["do", "terminal.open", "--folder", cwd, "--place", "right", "--name", name, "--argv", JSON.stringify(launchArgv)];
	const opened = jsonResult("herdr-app", openArgs);
	if (!opened.terminal || !opened.pane) fail(`launch: terminal.open returned no terminal/pane: ${JSON.stringify(opened)}`);
	const terminal = opened.terminal;
	jsonResult("hc", ["label", terminal, `attempt=${name}`]);
	// Name the pane for its purpose, such as "implementer: phase 1". Best effort: a pane keeps working unnamed.
	const title = value("--title") ?? name;
	const renamed = run("herdr-app", ["do", "pane.rename", "--pane", opened.pane, "--name", title]);
	const result = { attempt: name, pane: opened.pane, terminal, title: renamed.status === 0 ? title : null, argv: launchArgv, ready: null, promptSent: false, started: false };
	const stop = (reason, text) => {
		console.log(JSON.stringify({ ...result, error: reason, screen: lastLines(text ?? screen(terminal)) }, null, 2));
		process.exit(1);
	};

	// 1. Wait until the agent is ready for its prompt.
	const opened_ms = now();
	let lastScreen = null;
	let stableSince = now();
	let state;
	for (;;) {
		state = terminalState(terminal);
		if (state.error) stop(`hc get failed: ${state.error}`, "");
		if (state.finished) stop("the agent exited before it was ready");
		const text = screen(terminal);
		if (text !== lastScreen) {
			lastScreen = text;
			stableSince = now();
		}
		if (state.reported) {
			if (state.status === "blocked") stop("the agent is blocked before its prompt (a trust, sign-in or approval dialog?)", text);
			if (state.status === "idle" || state.status === "done") {
				if (DIALOG.test(lastLines(text))) stop("the agent shows a dialog; answer it in the pane, then send the prompt", text);
				result.ready = "status";
				break;
			}
		} else if (statusSupport !== "yes") {
			// Without status, a screen that has stopped changing is the only sign of readiness. An agent that might
			// report status gets a grace period first, so a slow first report isn't mistaken for silence.
			const grace = statusSupport === "no" ? 0 : GRACE_MS;
			if (text.trim() && now() - stableSince >= QUIET_MS && now() - opened_ms >= grace) {
				if (DIALOG.test(lastLines(text))) stop("the agent shows a dialog; answer it in the pane, then send the prompt", text);
				result.ready = "quiet";
				break;
			}
		}
		if (now() - opened_ms >= readyTimeout) {
			stop(statusSupport === "yes" ? "no status report from the agent before --ready-timeout" : "the agent was not ready before --ready-timeout", text);
		}
		sleep(POLL_MS);
	}

	// 2. Send the prompt. With status, only while the agent is still idle, so the paste can't answer a dialog.
	const before = { turn: state.turn, screen: lastScreen };
	const sendArgs = ["send", terminal, prompt, "--json"];
	if (result.ready === "status") sendArgs.push("--if", "idle");
	const sent = run("hc", sendArgs);
	if (sent.status !== 0) stop(`hc send failed: ${(sent.stderr || sent.stdout).trim()}`);
	result.promptSent = true;

	// 3. Check that the turn started: a working status or a new turn, or, without status, a changed screen.
	const startDeadline = now() + START_MS;
	while (now() < startDeadline) {
		const after = terminalState(terminal);
		if (after.finished) stop("the agent exited after its prompt");
		if (after.reported) {
			if (after.status === "working" || (after.turn != null && after.turn !== before.turn)) {
				result.started = true;
				break;
			}
			if (after.status === "blocked") {
				result.started = "blocked";
				break;
			}
		} else if (screen(terminal) !== before.screen) {
			// The paste alone changes the screen, so this only shows the prompt arrived.
			result.started = "unconfirmed";
			break;
		}
		sleep(POLL_MS);
	}
	console.log(JSON.stringify(result, null, 2));
	process.exit(result.started ? 0 : 1);
} else if (command === "wait") {
	const terminal = needed("--terminal");
	const timeout = seconds("--timeout", 7200);
	const doneFile = value("--done-file");
	const state = terminalState(terminal);
	if (state.error) fail(`wait: hc get failed: ${state.error}`);
	if (state.reported) {
		const waited = run("hc", ["wait", terminal, "--timeout", String(timeout), "--json"]);
		process.stdout.write(waited.stdout);
		if (waited.stderr) process.stderr.write(waited.stderr);
		process.exit(waited.status ?? 1);
	}
	// No status: hc wait can't tell a finished turn from a busy one, so watch for the done file instead.
	if (!doneFile) fail("wait: this agent reports no status to Herdr; pass --done-file <file> from the prompt");
	const deadline = now() + timeout * 1000;
	let reason = "timeout";
	for (;;) {
		if (fs.existsSync(doneFile)) {
			reason = "done-file";
			break;
		}
		const current = terminalState(terminal);
		if (current.finished) {
			reason = "exited";
			break;
		}
		if (current.reported) {
			// It started reporting after all; hand over to hc wait for the rest.
			const left = Math.max(1, Math.round((deadline - now()) / 1000));
			const waited = run("hc", ["wait", terminal, "--timeout", String(left), "--json"]);
			process.stdout.write(waited.stdout);
			process.exit(waited.status ?? 1);
		}
		if (now() >= deadline) break;
		sleep(POLL_MS);
	}
	const line = reason === "done-file" ? fs.readFileSync(doneFile, "utf8").trim().split("\n").pop() : null;
	console.log(JSON.stringify({ terminal, mode: "done-file", reason, line }, null, 2));
	process.exit(reason === "timeout" ? 3 : 0);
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
