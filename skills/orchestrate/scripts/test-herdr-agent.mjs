#!/usr/bin/env node
// Drives herdr-agent.mjs against fake hc and herdr-app. The fakes keep the terminal's state in files: status.json
// (what hc get prints) and screen.txt (what hc read prints). A send can move the state through SEND_STATUS and
// SEND_SCREEN. Prints nothing when every case passes.
import assert from "node:assert";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "herdr-agent-test-"));
const bin = path.join(tmp, "bin");
fs.mkdirSync(bin);
const logFile = path.join(tmp, "calls.log");
const statusFile = path.join(tmp, "status.json");
const screenFile = path.join(tmp, "screen.txt");
const promptFile = path.join(tmp, "prompt.txt");
fs.writeFileSync(promptFile, "hello prompt");
const script = path.join(here, "herdr-agent.mjs");

const mkFake = (name, body) => {
	const p = path.join(bin, name);
	fs.writeFileSync(p, `#!/usr/bin/env node\nimport fs from "node:fs";\nconst a = process.argv.slice(2);\nfs.appendFileSync(process.env.LOG, JSON.stringify({ bin: ${JSON.stringify(name)}, args: a }) + "\\n");\n${body}\n`);
	fs.chmodSync(p, 0o755);
};
mkFake("herdr-app", `
if (a.includes("pane.focus")) { console.log("{}"); process.exit(0); }
if (a.includes("terminal.open")) { console.log(JSON.stringify({ pane: "p1", terminal: "t1" })); process.exit(0); }
if (a.includes("pane.close")) { console.log(JSON.stringify({ ok: true })); process.exit(0); }
if (a.includes("pane.rename")) { if (process.env.FAIL_RENAME) process.exit(1); console.log("{}"); process.exit(0); }
console.error("unknown herdr-app"); process.exit(1);
`);
mkFake("hc", `
const state = () => JSON.parse(fs.readFileSync(process.env.STATUS_FILE, "utf8"));
if (a[0] === "label") { console.log("{}"); process.exit(0); }
if (a[0] === "get") { console.log(JSON.stringify(state())); process.exit(0); }
if (a[0] === "read") { process.stdout.write(fs.readFileSync(process.env.SCREEN_FILE, "utf8")); process.exit(0); }
if (a[0] === "send") {
	if (a.includes("--if") && state().status !== a[a.indexOf("--if") + 1]) { console.error("status is not idle"); process.exit(1); }
	if (process.env.SEND_STATUS) fs.writeFileSync(process.env.STATUS_FILE, JSON.stringify({ ...state(), status: process.env.SEND_STATUS }));
	if (process.env.SEND_SCREEN) fs.writeFileSync(process.env.SCREEN_FILE, process.env.SEND_SCREEN);
	console.log(JSON.stringify({ ok: true })); process.exit(0);
}
if (a[0] === "wait") { console.log(JSON.stringify({ reason: "idle" })); process.exit(0); }
if (a[0] === "kill") { console.log(JSON.stringify({ killed: true })); process.exit(0); }
if (a[0] === "rm") process.exit(0);
console.error("unknown hc " + a.join(" ")); process.exit(1);
`);

const fast = { HERDR_AGENT_POLL_MS: "20", HERDR_AGENT_QUIET_MS: "100", HERDR_AGENT_GRACE_MS: "200", HERDR_AGENT_START_MS: "500" };
const setup = (status, screenText) => {
	fs.writeFileSync(logFile, "");
	fs.writeFileSync(statusFile, JSON.stringify(status));
	fs.writeFileSync(screenFile, screenText);
};
const run = (args, extraEnv = {}) =>
	spawnSync(process.execPath, [script, ...args], {
		encoding: "utf8",
		env: { ...process.env, ...fast, PATH: bin + path.delimiter + process.env.PATH, LOG: logFile, STATUS_FILE: statusFile, SCREEN_FILE: screenFile, ...extraEnv },
	});
const calls = () => fs.readFileSync(logFile, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
const sends = () => calls().filter((c) => c.bin === "hc" && c.args[0] === "send");
const launch = (extra = [], env = {}) =>
	run(["launch", "--name", "a1", "--cwd", tmp, "--prompt-file", promptFile, ...extra, "--", "fake-agent", "--model", "test"], env);

const failures = [];
const check = (name, fn) => {
	try {
		fn();
	} catch (e) {
		failures.push(`${name}: ${e.message}`);
	}
};

check("status agent: waits for idle, sends only while idle, sees the turn start", () => {
	setup({ status: "idle", reported: true, turn: 0 }, "> ");
	const r = launch(["--status", "yes"], { SEND_STATUS: "working", SHELL: "/bin/zsh" });
	assert.equal(r.status, 0, r.stdout + r.stderr);
	const j = JSON.parse(r.stdout);
	assert.deepEqual([j.pane, j.terminal, j.ready, j.promptSent, j.started], ["p1", "t1", "status", true, true]);
	const open = calls().find((c) => c.args.includes("terminal.open"));
	assert(open.args.includes(JSON.stringify(["/bin/zsh", "-i", "-c", 'exec "$@"', "herdr-agent", "fake-agent", "--model", "test"])));
	assert.deepEqual(sends()[0].args.slice(-2), ["--if", "idle"]);
});

check("names the pane for its purpose", () => {
	setup({ status: "idle", reported: true }, "> ");
	let r = launch(["--title", "implementer: phase 1"], { SEND_STATUS: "working" });
	assert.equal(r.status, 0, r.stdout + r.stderr);
	const rename = calls().find((c) => c.args.includes("pane.rename"));
	assert.deepEqual(rename.args, ["do", "pane.rename", "--pane", "p1", "--name", "implementer: phase 1"]);
	assert.equal(JSON.parse(r.stdout).title, "implementer: phase 1");
	setup({ status: "idle", reported: true }, "> ");
	r = launch([], { SEND_STATUS: "working", FAIL_RENAME: "1" });
	assert.equal(r.status, 0, "a failed rename must not fail the launch");
	assert.equal(JSON.parse(r.stdout).title, null);
});

check("--no-shell launches the argv as given", () => {
	setup({ status: "idle", reported: true }, "> ");
	const r = launch(["--no-shell"], { SEND_STATUS: "working", SHELL: "/bin/zsh" });
	assert.equal(r.status, 0, r.stdout + r.stderr);
	const open = calls().find((c) => c.args.includes("terminal.open"));
	assert(open.args.includes(JSON.stringify(["fake-agent", "--model", "test"])));
});

check("without SHELL, the login shell from the user database is used", () => {
	setup({ status: "idle", reported: true }, "> ");
	const r = launch([], { SEND_STATUS: "working", SHELL: "" });
	assert.equal(r.status, 0, r.stdout + r.stderr);
	const shell = os.userInfo().shell;
	const j = JSON.parse(r.stdout);
	if (shell) assert.deepEqual(j.argv.slice(0, 3), [shell, "-i", "-c"]);
	else assert.deepEqual(j.argv, ["fake-agent", "--model", "test"]);
});

check("fish runs the agent with $argv", () => {
	setup({ status: "idle", reported: true }, "> ");
	launch([], { SEND_STATUS: "working", SHELL: "/usr/local/bin/fish" });
	const open = calls().find((c) => c.args.includes("terminal.open"));
	assert(open.args.includes(JSON.stringify(["/usr/local/bin/fish", "-i", "-c", "exec $argv", "fake-agent", "--model", "test"])));
});

check("the shell wrapper passes the agent its environment and arguments", () => {
	const home = fs.mkdtempSync(path.join(tmp, "home-"));
	fs.writeFileSync(path.join(home, ".bashrc"), "export FAKE_KEY=from-rc\n");
	const out = spawnSync("bash", ["-i", "-c", 'exec "$@"', "herdr-agent", "sh", "-c", 'echo "${FAKE_KEY:-missing} $1"', "x", "two words"], {
		encoding: "utf8",
		env: { HOME: home, PATH: process.env.PATH },
	});
	assert.equal(out.stdout.trim(), "from-rc two words");
});

check("--pane focuses before opening", () => {
	setup({ status: "idle", reported: true }, "> ");
	const r = launch(["--pane", "px"], { SEND_STATUS: "working" });
	assert.equal(r.status, 0, r.stdout + r.stderr);
	const c = calls();
	const focus = c.findIndex((x) => x.args.includes("pane.focus"));
	const open = c.findIndex((x) => x.args.includes("terminal.open"));
	assert(focus >= 0 && open > focus);
	assert(!c[open].args.includes("--pane"));
});

check("agent without status: sends once the screen is quiet", () => {
	setup({ status: null, reported: false }, "Cursor Agent\n> ");
	const r = launch(["--status", "no"], { SEND_SCREEN: "Cursor Agent\n> hello prompt\nworking..." });
	assert.equal(r.status, 0, r.stdout + r.stderr);
	const j = JSON.parse(r.stdout);
	assert.deepEqual([j.ready, j.promptSent, j.started], ["quiet", true, "unconfirmed"]);
	assert(!sends()[0].args.includes("--if"));
});

check("trust dialog: never sends", () => {
	setup({ status: null, reported: false }, "Do you trust the files in this folder?\n> Yes, proceed\n  No, exit");
	const r = launch(["--status", "no"]);
	assert.equal(r.status, 1);
	const j = JSON.parse(r.stdout);
	assert.equal(j.promptSent, false);
	assert.match(j.error, /dialog/);
	assert.equal(sends().length, 0);
});

check("blocked before the prompt: never sends", () => {
	setup({ status: "blocked", reported: true }, "Allow this?");
	const r = launch(["--status", "yes"]);
	assert.equal(r.status, 1);
	assert.match(JSON.parse(r.stdout).error, /blocked/);
	assert.equal(sends().length, 0);
});

check("status expected but never reported: times out without sending", () => {
	setup({ status: null, reported: false }, "> ");
	const r = launch(["--status", "yes", "--ready-timeout", "0.3"]);
	assert.equal(r.status, 1);
	assert.match(JSON.parse(r.stdout).error, /no status report/);
	assert.equal(sends().length, 0);
});

check("agent exits during startup", () => {
	setup({ status: null, reported: false, state: "finished" }, "error: not logged in");
	const r = launch();
	assert.equal(r.status, 1);
	assert.match(JSON.parse(r.stdout).error, /exited/);
});

check("prompt sent but the turn never starts", () => {
	setup({ status: "idle", reported: true, turn: 0 }, "> ");
	const r = launch(["--status", "yes"]);
	assert.equal(r.status, 1);
	const j = JSON.parse(r.stdout);
	assert.deepEqual([j.promptSent, j.started], [true, false]);
});

check("missing prompt file", () => {
	setup({ status: "idle", reported: true }, "> ");
	const r = run(["launch", "--name", "a3", "--cwd", tmp, "--prompt-file", path.join(tmp, "missing"), "--", "fake-agent"]);
	assert.notEqual(r.status, 0);
});

check("wait on a status agent uses hc wait", () => {
	setup({ status: "working", reported: true }, "");
	const r = run(["wait", "--terminal", "t1", "--timeout", "5"]);
	assert.equal(r.status, 0, r.stderr);
	assert(calls().some((c) => c.bin === "hc" && c.args[0] === "wait"));
});

check("wait without status needs --done-file", () => {
	setup({ status: null, reported: false }, "");
	const r = run(["wait", "--terminal", "t1"]);
	assert.equal(r.status, 2);
	assert.match(r.stderr, /--done-file/);
});

check("wait without status ends on the done file", () => {
	setup({ status: null, reported: false }, "");
	const done = path.join(tmp, "a1.done");
	fs.writeFileSync(done, "a1 DONE\n");
	const r = run(["wait", "--terminal", "t1", "--done-file", done, "--timeout", "5"]);
	fs.rmSync(done);
	assert.equal(r.status, 0, r.stderr);
	assert.deepEqual(JSON.parse(r.stdout), { terminal: "t1", mode: "done-file", reason: "done-file", line: "a1 DONE" });
	assert(!calls().some((c) => c.bin === "hc" && c.args[0] === "wait"));
});

check("wait without status times out", () => {
	setup({ status: null, reported: false }, "");
	const r = run(["wait", "--terminal", "t1", "--done-file", path.join(tmp, "never"), "--timeout", "0.2"]);
	assert.equal(r.status, 3);
	assert.equal(JSON.parse(r.stdout).reason, "timeout");
});

check("wait without status ends when the program exits", () => {
	setup({ status: null, reported: false, state: "finished" }, "");
	const r = run(["wait", "--terminal", "t1", "--done-file", path.join(tmp, "never"), "--timeout", "5"]);
	assert.equal(r.status, 0);
	assert.equal(JSON.parse(r.stdout).reason, "exited");
});

check("read and status", () => {
	setup({ status: "idle", reported: true }, "screen content");
	assert.equal(run(["read", "--terminal", "t1"]).stdout, "screen content");
	assert.equal(JSON.parse(run(["status", "--terminal", "t1"]).stdout).status, "idle");
});

check("close removes the terminal record", () => {
	setup({ status: "idle", reported: true }, "");
	const r = run(["close", "--terminal", "t1", "--pane", "p1"]);
	assert.equal(r.status, 0);
	assert(calls().some((c) => c.bin === "hc" && c.args[0] === "rm"));
});

if (failures.length) {
	console.error(failures.join("\n"));
	console.error(`kept ${tmp} for inspection`);
	process.exit(1);
}
fs.rmSync(tmp, { recursive: true, force: true });
