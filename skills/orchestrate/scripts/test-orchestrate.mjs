#!/usr/bin/env node
// Runs every case in fixtures/ and compares its output with expected.txt ("exit <code>", then the output).
// A case holds command.txt (a script in this folder and its arguments), an optional input/ folder copied to a
// temp work folder, and an optional setup.sh run there first, for example to build a git repo. {work} in
// command.txt, in input files and in expected.txt stands for that work folder. An optional show.txt names files,
// relative to the work folder, whose contents are compared too, after the output, each under "== <file>". An input
// bin/ folder goes first on PATH (after test-bin), made executable, so a case can stand in for pi or
// cursor-agent; test-bin provides fake hc/herdr-app. Git runs with a fixed identity and date so commits come out
// the same. Prints nothing when every case passes.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const fixtures = path.join(here, "fixtures");
const testBin = path.join(here, "test-bin");
const env = {
	...process.env,
	GIT_AUTHOR_NAME: "Fixture",
	GIT_AUTHOR_EMAIL: "fixture@example.invalid",
	GIT_COMMITTER_NAME: "Fixture",
	GIT_COMMITTER_EMAIL: "fixture@example.invalid",
	GIT_AUTHOR_DATE: "2026-01-01T00:00:00Z",
	GIT_COMMITTER_DATE: "2026-01-01T00:00:00Z",
	GIT_CONFIG_GLOBAL: os.devNull,
	GIT_CONFIG_NOSYSTEM: "1",
};

function copy(from, to, work) {
	fs.mkdirSync(to, { recursive: true });
	for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
		const source = path.join(from, entry.name);
		const target = path.join(to, entry.name);
		if (entry.isDirectory()) copy(source, target, work);
		else fs.writeFileSync(target, fs.readFileSync(source, "utf8").replaceAll("{work}", work));
	}
}

const problems = [];
for (const name of fs.readdirSync(fixtures).sort()) {
	const caseDir = path.join(fixtures, name);
	if (!fs.statSync(caseDir).isDirectory()) continue;
	const work = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "orchestrate-")));
	try {
		if (fs.existsSync(path.join(caseDir, "input"))) copy(path.join(caseDir, "input"), work, work);
		if (fs.existsSync(path.join(caseDir, "setup.sh"))) {
			const setup = spawnSync("bash", [path.join(caseDir, "setup.sh")], { cwd: work, env: { ...env, WORK: work }, encoding: "utf8" });
			if (setup.status !== 0) {
				problems.push(`fixtures/${name}: setup.sh failed:\n${setup.stdout}${setup.stderr}`);
				continue;
			}
		}
		const [script, ...args] = fs.readFileSync(path.join(caseDir, "command.txt"), "utf8").trim().split(/\s+/).map((a) => a.replaceAll("{work}", work));
		const bin = path.join(work, "bin");
		if (fs.existsSync(bin)) for (const f of fs.readdirSync(bin)) fs.chmodSync(path.join(bin, f), 0o755);
		const prependedBin = fs.existsSync(bin) ? bin + path.delimiter + testBin : testBin;
		const caseEnv = { ...env, PATH: prependedBin + path.delimiter + env.PATH };
		const run = spawnSync(process.execPath, [path.join(here, script), ...args], { cwd: work, env: caseEnv, encoding: "utf8" });
		const shown = fs.existsSync(path.join(caseDir, "show.txt"))
			? fs.readFileSync(path.join(caseDir, "show.txt"), "utf8").trim().split(/\s+/)
			: [];
		const files = shown.map((f) => `\n== ${f}\n${fs.existsSync(path.join(work, f)) ? fs.readFileSync(path.join(work, f), "utf8").trimEnd() : "(missing)"}`);
		const actual = `${run.stdout}${run.stderr}`.trimEnd().concat(...files).split(work).join("{work}");
		const [first, ...lines] = fs.readFileSync(path.join(caseDir, "expected.txt"), "utf8").trimEnd().split(/\r?\n/);
		const expectedExit = Number(first.match(/^exit (\d+)$/)?.[1]);
		if (process.env.UPDATE_EXPECTED === "1") {
			fs.writeFileSync(path.join(caseDir, "expected.txt"), `exit ${run.status}\n${actual}\n`);
		} else if (run.status !== expectedExit || actual !== lines.join("\n")) {
			problems.push(`fixtures/${name}: expected exit ${expectedExit}:\n${lines.join("\n")}\ngot exit ${run.status}:\n${actual}`);
		}
	} finally {
		fs.rmSync(work, { recursive: true, force: true });
	}
}

if (problems.length) {
	console.log(problems.join("\n\n"));
	process.exit(1);
}
