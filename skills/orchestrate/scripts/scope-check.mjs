#!/usr/bin/env node
// Checks one candidate before the orchestrator reads its diff. No dependencies.
//
//   scope-check.mjs <worktree> <base> <allowed glob>...
//
// candidate: the worktree's HEAD is a new commit on top of <base>.
// scope: every path that differs from <base> (committed, staged, unstaged and untracked, both paths of a rename)
// matches an allowed glob. "*" matches within one path segment, "**" across segments, and a glob ending in "/"
// matches everything under that folder. Prints one line per check and each path outside the globs; exits 0 when
// both pass, 1 when one fails, 2 on a usage or git error.
import { spawnSync } from "node:child_process";

const [worktree, base, ...globs] = process.argv.slice(2);
if (!worktree || !base || !globs.length) {
	console.error("Usage: scope-check.mjs <worktree> <base> <allowed glob>...");
	process.exit(2);
}
const git = (...gitArgs) => {
	const run = spawnSync("git", ["-C", worktree, ...gitArgs], { encoding: "utf8" });
	if (run.status !== 0 && gitArgs[0] !== "merge-base") {
		console.error("git " + gitArgs.join(" ") + " failed: " + run.stderr.trim());
		process.exit(2);
	}
	return run;
};
const head = git("rev-parse", "HEAD").stdout.trim();
const baseCommit = git("rev-parse", base + "^{commit}").stdout.trim();
let failed = false;
if (head === baseCommit) {
	console.log("candidate: FAIL, HEAD is the base " + base + "; commit the tasks first");
	failed = true;
} else if (git("merge-base", "--is-ancestor", baseCommit, head).status !== 0) {
	console.log("candidate: FAIL, HEAD " + head.slice(0, 7) + " is not on top of " + base);
	failed = true;
} else {
	const count = git("rev-list", "--count", baseCommit + ".." + head).stdout.trim();
	console.log("candidate: " + count + " new commit" + (count === "1" ? "" : "s") + " on " + base);
}
// -z keeps paths with spaces or non-ASCII letters unquoted. Each record is a status, then one path, or two for a
// rename or copy (R<score> or C<score>).
const paths = new Set();
const diff = git("diff", "-z", "--name-status", "-M", baseCommit).stdout.split("\0").filter(Boolean);
for (let i = 0; i < diff.length; ) {
	const twoPaths = /^[RC]/.test(diff[i]);
	for (const p of diff.slice(i + 1, i + (twoPaths ? 3 : 2))) paths.add(p);
	i += twoPaths ? 3 : 2;
}
for (const p of git("ls-files", "-z", "--others", "--exclude-standard").stdout.split("\0").filter(Boolean)) paths.add(p);
const toRegex = (glob) => {
	const g = glob.endsWith("/") ? glob + "**" : glob;
	let out = "";
	for (let i = 0; i < g.length; i += 1) {
		if (g[i] === "*" && g[i + 1] === "*") {
			out += g[i + 2] === "/" ? "(?:.*/)?" : ".*";
			i += g[i + 2] === "/" ? 2 : 1;
		} else if (g[i] === "*") out += "[^/]*";
		else if (g[i] === "?") out += "[^/]";
		else out += /[.+^$(){}|[\]\\]/.test(g[i]) ? "\\" + g[i] : g[i];
	}
	return new RegExp("^" + out + "$");
};
const allowed = globs.map(toRegex);
const outside = [...paths].sort().filter((p) => !allowed.some((r) => r.test(p)));
if (outside.length) {
	console.log("scope: FAIL, " + outside.length + " of " + paths.size + " changed paths are outside the allowed globs");
	for (const p of outside) console.log("outside: " + p);
	failed = true;
} else {
	console.log("scope: " + paths.size + " changed path" + (paths.size === 1 ? "" : "s") + ", all allowed");
}
process.exit(failed ? 1 : 0);
