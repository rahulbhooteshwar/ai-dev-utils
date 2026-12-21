#!/usr/bin/env node
// Runs check-spec.mjs on every case in fixtures/ and compares its output with the case's expected.txt.
// A case is fixtures/<case>/input/ (the spec folder) and fixtures/<case>/expected.txt: "exit <code>" on the first
// line, then the expected output lines, with paths relative to the input folder. An optional command.txt runs
// another script in this folder instead, as in "check-spec.mjs --rules"; {input} is the input folder,
// which is empty when the case has none. It also checks that check-spec.mjs's fail calls and RULES table match. Each input is copied to a temp
// folder first, so a case can hold folders git won't store: "dot-git" becomes ".git" and "node-modules" becomes
// "node_modules". The copy also drops the check:allow-secret marker, so the toolkit's secret scan can skip the
// fixture lines that only look like secrets while the checker still sees them. Prints nothing when all cases pass.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const fixtures = path.join(here, "fixtures");
const RENAMES = { "dot-git": ".git", "node-modules": "node_modules" };
const MARKER = / *check:allow-secret/g;

function copy(from, to) {
	fs.mkdirSync(to, { recursive: true });
	for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
		const source = path.join(from, entry.name);
		const target = path.join(to, RENAMES[entry.name] ?? entry.name);
		if (entry.isDirectory()) copy(source, target);
		else fs.writeFileSync(target, fs.readFileSync(source, "utf8").replace(MARKER, ""));
	}
}

const problems = [];
for (const name of fs.readdirSync(fixtures).sort()) {
	const caseDir = path.join(fixtures, name);
	if (!fs.statSync(caseDir).isDirectory()) continue;
	const [first, ...lines] = fs.readFileSync(path.join(caseDir, "expected.txt"), "utf8").trimEnd().split(/\r?\n/);
	const expectedExit = Number(first.match(/^exit (\d+)$/)?.[1]);
	const temp = fs.mkdtempSync(path.join(os.tmpdir(), "check-spec-"));
	try {
		const input = path.join(temp, "input");
		if (fs.existsSync(path.join(caseDir, "input"))) copy(path.join(caseDir, "input"), input);
		else fs.mkdirSync(input);
		const commandFile = path.join(caseDir, "command.txt");
		const [script, ...args] = fs.existsSync(commandFile)
			? fs.readFileSync(commandFile, "utf8").trim().split(/\s+/).map((a) => a.replaceAll("{input}", input))
			: ["check-spec.mjs", input];
		const run = spawnSync(process.execPath, [path.join(here, script), ...args], { encoding: "utf8" });
		const actual = `${run.stdout}${run.stderr}`.trimEnd().split(input + path.sep).join("").split(input).join("{input}");
		const expected = lines.join("\n");
		if (run.status !== expectedExit || actual !== expected) {
			problems.push(`fixtures/${name}: expected exit ${expectedExit}:\n${expected}\ngot exit ${run.status}:\n${actual}`);
		}
	} finally {
		fs.rmSync(temp, { recursive: true, force: true });
	}
}

// Every fail call names a rule from check-spec.mjs's RULES table, and every rule is named by a fail call.
const checker = fs.readFileSync(path.join(here, "check-spec.mjs"), "utf8");
const table = [...checker.slice(checker.indexOf("const RULES = ["), checker.indexOf("];", checker.indexOf("const RULES = ["))).matchAll(/^\t\["([a-z-]+)",/gm)].map((m) => m[1]);
const calls = [...checker.matchAll(/\bfail\(\s*("[a-z-]+"|[^,)]*)/g)].map((m) => m[1]).filter((arg) => arg !== "rule");
if (!table.length || !calls.length) problems.push(`check-spec.mjs: read ${table.length} rules and ${calls.length} fail calls; expected some of each`);
for (const arg of calls) if (!table.includes(arg.replace(/"/g, ""))) problems.push(`check-spec.mjs: fail(${arg}, ...) names no rule in RULES`);
for (const id of table) if (!calls.includes(`"${id}"`)) problems.push(`check-spec.mjs: rule ${id} is named by no fail call`);

if (problems.length) {
	console.log(problems.join("\n\n"));
	process.exit(1);
}
