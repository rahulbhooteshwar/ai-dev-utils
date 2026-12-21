#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

// Every rule the checker enforces, one row each. Each problem it reports names one of these IDs in its fail call.
const RULES = [
	["status-line", "Every document starts with a Status line in its first five lines: one of the six states, at most 120 characters. A program README's Status line is at most 120 characters too."],
	["long-dash", "No em or en dashes outside code."],
	["secret", "No line that looks like a secret; a line that holds check:allow-secret is skipped. Scans every file, except in .git and node_modules."],
	["viewer-line-number", "No .md or .txt line that starts with a line number copied from a file viewer."],
	["diagram-row-width", "A Mermaid left-to-right row has at most four nodes."],
	["diagram-double-edge", "At most one Mermaid flowchart edge between two nodes."],
	["one-level", "A folder holds spec.md (Lite) or Standard documents, not both."],
	["one-requirements-file", "A Standard spec has requirements.md or bugfix.md, not both."],
	["requirements-needed", "tasks.md needs requirements.md or bugfix.md."],
	["requirement-check", "Every requirement row has a Check."],
	["rg-count-zero", "A Done when line or a table row's cell backticks an rg command that ends in -c or --count, with no pipe after rg, and says it prints 0."],
	["requirement-groups", "A feature has R-n rows; a bugfix has C-n, R-n and U-n rows."],
	["prd-import", "prd.md has no Mermaid and only full URLs in its links."],
	["design-verification", "design.md has a ## Verification design section."],
	["design-coverage", "design.md cites every requirement ID."],
	["task-headings", "tasks.md or spec.md has #### task headings."],
	["task-fields", "Every task has Depends on, Implements, Changes, Done when, Evidence, Rollback and Status; Lite tasks may leave out Depends on and Rollback."],
	["task-evidence", "A Done task names its evidence file, the file exists, and it has non-empty ## Command, ## Expected, ## Before and ## After sections."],
	["task-coverage", "Every requirement is implemented by a task."],
	["plan-status", "The Status of tasks.md or spec.md follows its tasks: Implementing once one is Done, Verifying once all are, and Done only when every task is."],
	["verification-review", "A Done tasks.md or spec.md has ## Verification review with Reviewer, Date and Result: pass; a self-check (Reviewer: self) names the evidence files it read."],
	["final-review-link", "A Done spec with a final review names the latest one under Review, and it is a clean APPROVE."],
	["review-file", "A review file has Reviewer, Date and Verdict lines, blocker, major or minor severities, and answers that start with FIX:, CONTEST:, ESCALATE: or DECLINE: and a proof or reason, DECLINE only on a minor."],
	["review-open", "Once a review's target is accepted, every finding has an answer and none is still ESCALATE."],
	["program-index", "A program README's index cells match each spec's Status lines, with Lite in the Design and Tasks cells of a Lite child."],
];

if (process.argv[2] === "--rules") {
	for (const [id, text] of RULES) console.log(`${id}: ${text}`);
	process.exit(0);
}
const dir = process.argv[2];
if (!dir || !fs.existsSync(dir)) {
	console.error("Usage: node check-spec.mjs <spec-dir> | --rules");
	process.exit(2);
}

const TASK_FIELDS = ["Depends on", "Implements", "Changes", "Done when", "Evidence", "Rollback", "Status"];
// Lite tasks run in order, and undoing one means reverting its change unless the task says otherwise.
const LITE_TASK_FIELDS = TASK_FIELDS.filter((field) => field !== "Depends on" && field !== "Rollback");
const STANDARD_FILES = ["requirements.md", "bugfix.md", "design.md", "tasks.md"];
// reviews/<target>-r<round>-<reviewer>.md; other files in reviews/ are not checked.
const REVIEW_NAME = /^(requirements|design|tasks|spec|final)-r(\d+)-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const REVIEW_HEADER = ["Reviewer", "Date"];
const SEVERITIES = new Set(["blocker", "major", "minor"]);
const ANSWER = /^(FIX|CONTEST|ESCALATE|DECLINE):\s*\S/;
const VERDICT = /^Verdict: (APPROVE WITH CHANGES|APPROVE|REWORK)\s*$/;
const ACCEPTED = new Set(["Approved", "Implementing", "Verifying", "Done"]);
const EVIDENCE_SECTIONS = ["Command", "Expected", "Before", "After"];
const REVIEW_FIELDS = ["Reviewer", "Date", "Result"];
const STATE = /^(Draft|In review|Approved|Implementing|Verifying|Done)\b/;
const STATUS = new RegExp(`^Status: ${STATE.source.slice(1)}`);
const MAX_STATUS_CHARS = 120;
// The generic rule needs a value with a digit that doesn't start with "-" or "/", so the names, CSS variables
// and regex literals in design-token code pass.
const SECRET =
	/(ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY|(password|passwd|secret|token|api[_-]?key)["']?\s*[:=]\s*["']?(?![-/])(?=[\w+/=.~-]*\d)[\w+/=.~-]{6,})/i;
const ALLOW_SECRET_MARKER = "check:allow-secret";
const VIEWER_LINE_NUMBER = /^ +\d+\|/;
// rg -c and --count print nothing and exit 1 when nothing matches, so a "prints 0" expectation can never pass.
const PRINTS_ZERO = /\bprints (?:`0`|0)(?!\w|\.\d)/;
const CODE_SPAN = /`([^`]*)`/g;
const QUOTED_TEXT = /'[^']*'|"[^"]*"/g;
const RG_COUNT_FLAG = /(?:^|\s)(?:-c|--count)(?:\s|$)/;
const INDEX_COLUMNS = { Requirements: ["requirements.md", "bugfix.md", "spec.md"], Design: ["design.md"], Tasks: ["tasks.md"] };
const MAX_SCANNED_BYTES = 5 * 1024 * 1024;
const SKIPPED_DIRS = new Set([".git", "node_modules"]);
// Measured: at an 880 px page width, a fifth node with two-line labels shrinks a row's text to 12.5 px.
const MAX_NODES_PER_ROW = 4;
const HORIZONTAL = new Set(["LR", "RL"]);
const MERMAID_KEYWORDS = /^(classDef|class|style|linkStyle|click|%%)\b/;
const ARROW = /\s*<?[-=.]{2,}[>xo]?\s*/;

const problems = [];
const fail = (rule, file, line, message) => {
	if (!RULES.some(([id]) => id === rule)) throw new Error(`unknown rule ${rule}`);
	problems.push(`${path.join(dir, file)}:${line}: ${message}`);
};
const read = (file) => {
	const full = path.join(dir, file);
	return fs.existsSync(full) ? fs.readFileSync(full, "utf8").split(/\r?\n/) : null;
};
const withoutCode = (text) => text.replace(/`[^`]*`/g, "``");
const statusOf = (lines) => {
	const index = lines.slice(0, 5).findIndex((l) => STATUS.test(l));
	return index === -1 ? null : { line: index + 1, text: lines[index], state: lines[index].slice(8).match(STATE)[1] };
};

function checkCommon(file, lines) {
	const status = statusOf(lines);
	if (!status) {
		fail("status-line", file, 1, "no Status line in the first five lines");
	} else if (status.text.length > MAX_STATUS_CHARS) {
		fail("status-line",
			file,
			status.line,
			`Status line has ${status.text.length} characters, max ${MAX_STATUS_CHARS}; keep the state, date and approver, and list later changes under ## Changes after approval`,
		);
	}
	lines.forEach((l, i) => {
		if (/[\u2013\u2014]/.test(withoutCode(l))) fail("long-dash", file, i + 1, "long dash");
	});
}

function scanFiles(relative = "") {
	for (const entry of fs.readdirSync(path.join(dir, relative), { withFileTypes: true })) {
		const file = path.join(relative, entry.name);
		if (entry.isDirectory()) {
			if (!SKIPPED_DIRS.has(entry.name)) scanFiles(file);
		} else if (entry.isFile() && fs.statSync(path.join(dir, file)).size <= MAX_SCANNED_BYTES) {
			const isText = /\.(md|txt)$/.test(entry.name);
			read(file).forEach((l, i) => {
				if (SECRET.test(l) && !l.includes(ALLOW_SECRET_MARKER)) fail("secret", file, i + 1, "possible secret");
				if (isText && VIEWER_LINE_NUMBER.test(l)) fail("viewer-line-number", file, i + 1, "line starts with a line number copied from a file viewer");
			});
		}
	}
}

scanFiles();

function checkDiagrams(file, lines) {
	let scopes = null;
	let links = new Set();
	const closeScope = () => {
		const scope = scopes.pop();
		if (HORIZONTAL.has(scope.direction) && scope.nodes.size > MAX_NODES_PER_ROW) {
			fail("diagram-row-width", file, scope.line, `a left-to-right row has ${scope.nodes.size} nodes, max ${MAX_NODES_PER_ROW}; it renders too small to read`);
		}
	};
	lines.forEach((raw, i) => {
		const line = raw.trim();
		if (scopes === null) {
			if (/^(```|~~~)\s*mermaid\b/.test(line)) {
				scopes = [];
				links = new Set();
			}
			return;
		}
		if (/^(```|~~~)/.test(line)) {
			while (scopes.length) closeScope();
			scopes = null;
			return;
		}
		const header = line.match(/^(?:flowchart|graph)\s+(LR|RL|TD|TB|BT)\b/);
		if (header) {
			scopes.push({ direction: header[1], nodes: new Set(), line: i + 1 });
			return;
		}
		if (!scopes.length || !line || MERMAID_KEYWORDS.test(line)) return;
		const direction = line.match(/^direction\s+(LR|RL|TD|TB|BT)\b/);
		if (direction) {
			scopes.at(-1).direction = direction[1];
			return;
		}
		if (/^subgraph\b/.test(line)) {
			scopes.push({ direction: scopes.at(-1).direction, nodes: new Set(), line: i + 1 });
			return;
		}
		if (line === "end") {
			if (scopes.length > 1) closeScope();
			return;
		}
		const seen = new Set(scopes.flatMap((scope) => [...scope.nodes]));
		const bare = line
			.replace(/"[^"]*"/g, '""')
			.replace(/\|[^|]*\|/g, "")
			.replace(/--\s[^>]*?-->/g, "-->");
		const groups = bare
			.split(ARROW)
			.map((segment) => segment.split(/\s*&\s*/).map((part) => part.match(/^[A-Za-z_][\w-]*/)?.[0]).filter(Boolean));
		for (const id of groups.flat()) if (!seen.has(id)) scopes.at(-1).nodes.add(id);
		for (let k = 0; k + 1 < groups.length; k += 1) {
			for (const from of groups[k]) {
				for (const to of groups[k + 1]) {
					const pair = [from, to].sort().join(" and ");
					if (links.has(pair)) fail("diagram-double-edge", file, i + 1, `two edges between ${pair}; GitHub draws them on top of each other`);
					links.add(pair);
				}
			}
		}
	});
}

// True when the command's last part is an rg call with -c or --count and nothing piped after it. Quoted text is
// removed first, so a pattern such as 'a|b' does not count as a pipe.
function isRgCountWithoutPipe(command) {
	const withoutQuotedText = command.replace(QUOTED_TEXT, "''");
	const lastRg = [...withoutQuotedText.matchAll(/\brg\b/g)].at(-1);
	if (!lastRg) return false;
	const afterRg = withoutQuotedText.slice(lastRg.index + lastRg[0].length);
	return !afterRg.includes("|") && RG_COUNT_FLAG.test(afterRg);
}

// A Done when line, its indented sub-items, and table rows (the Check cells) hold the verification commands.
function checkRgCountZero(file, lines) {
	let inDoneWhen = false;
	lines.forEach((line, i) => {
		if (line.startsWith("- Done when:")) inDoneWhen = true;
		else if (!/^\s/.test(line)) inDoneWhen = false;
		if (!(inDoneWhen || line.startsWith("|"))) return;
		const segments = line.startsWith("|") ? line.split(/<br\s*\/?>/i) : [line];
		const flagged = segments.some(
			(segment) =>
				PRINTS_ZERO.test(segment) &&
				[...segment.matchAll(CODE_SPAN)].some(([, command]) => isRgCountWithoutPipe(command)),
		);
		if (flagged) {
			fail("rg-count-zero", file, i + 1, 'rg -c and --count print nothing and exit 1 when nothing matches, so "prints 0" never holds; expect "prints nothing and exits 1", or use "! <command> | rg -q <pattern>" (exits 0 when nothing matches)');
		}
	});
}

for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
	if (!entry.isFile() || !entry.name.endsWith(".md")) continue;
	const lines = read(entry.name);
	checkDiagrams(entry.name, lines);
	checkRgCountZero(entry.name, lines);
}

const has = (file) => fs.existsSync(path.join(dir, file));
const isMixed = has("spec.md") && STANDARD_FILES.some(has);
if (isMixed) fail("one-level", "spec.md", 1, "pick one level; to move to Standard, split spec.md into requirements.md (or bugfix.md), design.md and tasks.md");

const isBugfix = has("bugfix.md");
const requirementsFile = isBugfix ? "bugfix.md" : "requirements.md";
if (isBugfix && has("requirements.md")) {
	fail("one-requirements-file", "requirements.md", 1, "a spec has requirements.md or bugfix.md, not both");
}
const requirements = read(requirementsFile);
let ids = [];
if (requirements) {
	checkCommon(requirementsFile, requirements);
	ids = checkRequirements(requirementsFile, requirements, isBugfix);
} else if (has("tasks.md")) {
	fail("requirements-needed", "requirements.md", 1, "missing (or bugfix.md for a bugfix spec); tasks.md needs it");
}

function checkRequirements(file, lines, bugfix) {
	const found = [];
	lines.forEach((l, i) => {
		const row = l.match(/^\| ([CRNU]-\d+) \|/);
		if (!row) return;
		found.push(row[1]);
		const cells = withoutCode(l).split("|").slice(1, -1).map((c) => c.trim());
		const check = cells.at(-1);
		if (cells.length < 4 || !check || check === row[1]) fail("requirement-check", file, i + 1, `${row[1]} has no Check`);
	});
	const requiredGroups = bugfix ? ["C", "R", "U"] : ["R"];
	for (const group of requiredGroups) {
		if (!found.some((id) => id.startsWith(`${group}-`))) fail("requirement-groups", file, 1, `no ${group}-n rows`);
	}
	return found;
}

const prd = read("prd.md");
if (prd) {
	checkCommon("prd.md", prd);
	let inFence = false;
	prd.forEach((l, i) => {
		if (/^\s*(```|~~~)\s*mermaid\b/.test(l)) {
			fail("prd-import", "prd.md", i + 1, "Mermaid shows as code in Google Docs; use a text diagram, an image or a Lucid link");
		}
		if (/^\s*(```|~~~)/.test(l)) inFence = !inFence;
		if (inFence) return;
		for (const [, target] of withoutCode(l).matchAll(/\]\(([^)\s]*)[^)]*\)/g)) {
			if (!/^(https?|mailto):/i.test(target)) fail("prd-import", "prd.md", i + 1, `link "${target}" is not a full URL`);
		}
	});
}

const design = read("design.md");
if (design) {
	checkCommon("design.md", design);
	if (!design.some((l) => l.trim() === "## Verification design")) fail("design-verification", "design.md", 1, "no ## Verification design section");
	const text = design.join("\n");
	for (const id of ids) if (!new RegExp(`\\b${id}\\b`).test(text)) fail("design-coverage", "design.md", 1, `${id} is not covered`);
}

const tasks = read("tasks.md");
if (tasks) {
	checkCommon("tasks.md", tasks);
	checkTasks("tasks.md", tasks, ids, TASK_FIELDS);
}

const lite = !isMixed && read("spec.md");
if (lite) {
	checkCommon("spec.md", lite);
	const liteIds = checkRequirements("spec.md", lite, lite.some((l) => /^## Current behavior\s*$/.test(l)));
	checkTasks("spec.md", lite, liteIds, LITE_TASK_FIELDS);
}

function checkTasks(file, lines, requirementIds, fields) {
	const blocks = [];
	lines.forEach((l, i) => {
		if (l.startsWith("#### ")) blocks.push({ title: l.slice(5), line: i + 1, body: [] });
		else if (blocks.length) blocks.at(-1).body.push(l);
	});
	if (blocks.length === 0) fail("task-headings", file, 1, "no #### task headings");
	const implemented = new Set();
	for (const block of blocks) {
		for (const field of fields) {
			if (!block.body.some((l) => l.startsWith(`- ${field}:`))) fail("task-fields", file, block.line, `"${block.title}" has no ${field}`);
		}
		const implementsLine = block.body.find((l) => l.startsWith("- Implements:")) ?? "";
		for (const id of implementsLine.match(/\b[CRNU]-\d+\b/g) ?? []) implemented.add(id);
		const evidenceLine = block.body.find((l) => l.startsWith("- Evidence:")) ?? "";
		const evidencePath = evidenceLine.match(/`([^`]+)`/)?.[1];
		const isDone = block.body.some((l) => /^- Status: Done\b/.test(l));
		block.isDone = isDone;
		if (isDone && !evidencePath) {
			fail("task-evidence", file, block.line, `"${block.title}" is Done but its Evidence names no \`evidence/<task-id>.txt\` path`);
		} else if (isDone && !fs.existsSync(path.join(dir, evidencePath))) {
			fail("task-evidence", file, block.line, `"${block.title}" is Done but ${evidencePath} does not exist`);
		} else if (isDone && evidencePath) {
			checkEvidence(evidencePath);
		}
	}
	for (const id of requirementIds) if (!implemented.has(id)) fail("task-coverage", file, 1, `${id} is not implemented by any task`);
	const status = statusOf(lines);
	const doneCount = blocks.filter((block) => block.isDone).length;
	if (status?.state === "Done" || status?.state === "Verifying") {
		for (const block of blocks) {
			if (!block.isDone) fail("plan-status", file, block.line, `${file} is ${status.state} but "${block.title}" is not`);
		}
		if (status.state === "Done") checkReview(file, lines);
	} else if (status && blocks.length && doneCount === blocks.length) {
		fail("plan-status", file, status.line, "every task is Done; set Status: Verifying until the final review passes, then Done");
	} else if (status && doneCount && status.state !== "Implementing") {
		fail("plan-status", file, status.line, `${doneCount} of ${blocks.length} tasks are Done; set Status: Implementing`);
	}
}

checkReviews(lite ? "spec.md" : "tasks.md", lite || tasks);
checkProgramIndex();

function tableRows(body) {
	const rows = (body ?? []).filter((l) => l.startsWith("|")).map((l) => ({ cells: l.split(/(?<!\\)\|/).slice(1, -1).map((c) => c.trim()), raw: l }));
	return { header: rows[0]?.cells ?? [], rows: rows.slice(2) };
}

function reviewTargetState(target) {
	if (target === "requirements") return statusOf(read(requirementsFile) ?? [])?.state;
	if (target === "design" || target === "tasks" || target === "spec") return statusOf(read(`${target}.md`) ?? [])?.state;
	return null;
}

function checkReviews(planFile, plan) {
	const reviewsDir = path.join(dir, "reviews");
	if (!fs.existsSync(reviewsDir)) return;
	const planState = plan ? statusOf(plan)?.state : null;
	const finals = [];
	for (const name of fs.readdirSync(reviewsDir).sort()) {
		const match = name.match(REVIEW_NAME);
		if (!match) continue;
		const [, target, round] = match;
		if (target === "final") finals.push({ name, round: Number(round) });
		const accepted = planState === "Done" || (target !== "final" && ACCEPTED.has(reviewTargetState(target)));
		checkReviewFile(path.join("reviews", name), read(path.join("reviews", name)), accepted);
	}
	if (planState === "Done" && finals.length) {
		const latest = finals.sort((a, b) => a.round - b.round).at(-1).name;
		const review = sectionBodies(plan)["Verification review"] ?? [];
		const linked = review.find((l) => l.startsWith("Review:"))?.match(/reviews\/[^\s`)]+\.md/)?.[0];
		if (linked !== `reviews/${latest}`) fail("final-review-link", planFile, 1, `## Verification review names ${linked ?? "no Review"}; it must name the latest final review, reviews/${latest}`);
		else if (read(path.join("reviews", latest)).find((l) => VERDICT.test(l))?.match(VERDICT)[1] !== "APPROVE") {
			fail("final-review-link", planFile, 1, `reviews/${latest} is not a clean APPROVE; add its gaps as a Review fixes phase and review again`);
		}
	}
}

function checkReviewFile(file, lines, accepted) {
	const firstSection = lines.findIndex((l) => l.startsWith("## "));
	const header = lines.slice(0, firstSection === -1 ? lines.length : firstSection);
	for (const name of REVIEW_HEADER) {
		if (!header.some((l) => l.startsWith(`${name}:`) && l.slice(name.length + 1).trim())) fail("review-file", file, 1, `no ${name}: line in the header`);
	}
	if (!lines.some((l) => VERDICT.test(l))) fail("review-file", file, 1, "no Verdict: APPROVE, APPROVE WITH CHANGES or REWORK line");
	const findings = tableRows(sectionBodies(lines).Findings);
	const severityAt = findings.header.indexOf("Severity");
	const answerAt = findings.header.indexOf("Answer");
	if (findings.rows.length && (severityAt === -1 || answerAt === -1)) {
		fail("review-file", file, 1, "## Findings needs Severity and Answer columns");
		return;
	}
	for (const { cells, raw } of findings.rows) {
		const at = lines.indexOf(raw) + 1;
		const [id, severity, answer] = [cells[0], cells[severityAt], cells[answerAt] ?? ""];
		const word = answer.match(ANSWER)?.[1];
		if (!SEVERITIES.has(severity)) fail("review-file", file, at, `${id} has severity "${severity}"; use blocker, major or minor`);
		if (answer && !word) fail("review-file", file, at, `${id} has answer "${answer}"; start it with FIX:, CONTEST:, ESCALATE: or DECLINE: and give the proof or reason`);
		else if (word === "DECLINE" && severity !== "minor") fail("review-file", file, at, `${id} is ${severity}; DECLINE is only for a minor finding`);
		if (!accepted) continue;
		if (!answer) fail("review-open", file, at, `${id} (${severity}) has no answer, and its target is accepted`);
		else if (word === "ESCALATE") fail("review-open", file, at, `${id} is still ESCALATE; replace it with the user's ruling, as FIX or CONTEST with Decided <date> by <name>`);
	}
}

function checkProgramIndex() {
	const readme = read("README.md");
	if (!readme) return;
	let header = null;
	readme.forEach((l, i) => {
		if (!l.startsWith("|")) {
			header = null;
			return;
		}
		const cells = l.split("|").slice(1, -1).map((c) => c.trim());
		if (!header) {
			if (cells.includes("Folder")) header = cells;
			return;
		}
		const folder = cells[header.indexOf("Folder")]?.match(/`([^`]+?)\/?`/)?.[1];
		if (!folder) return;
		for (const [column, names] of Object.entries(INDEX_COLUMNS)) {
			const columnIndex = header.indexOf(column);
			if (columnIndex === -1) continue;
			if (column !== "Requirements" && fs.existsSync(path.join(dir, folder, "spec.md"))) {
				if (cells[columnIndex] !== "Lite") {
					fail("program-index", "README.md", i + 1, `${column} reads "${cells[columnIndex] ?? ""}", but ${path.join(folder, "spec.md")} is a Lite spec; write Lite`);
				}
				continue;
			}
			const listed = cells[columnIndex]?.match(STATE)?.[1];
			const file = names.map((name) => path.join(folder, name)).find((f) => fs.existsSync(path.join(dir, f)));
			const actual = file && statusOf(read(file))?.state;
			if (file && !actual) continue;
			if (listed && !file) fail("program-index", "README.md", i + 1, `${column} reads ${listed}, but ${path.join(folder, names[0])} does not exist`);
			else if (!listed && file) fail("program-index", "README.md", i + 1, `${column} has no status, but ${file} is ${actual}`);
			else if (listed !== actual) fail("program-index", "README.md", i + 1, `${column} reads ${listed}, but ${file} is ${actual}`);
		}
	});
	if (!readme.some((l) => l.startsWith("|") && l.includes("Folder"))) return;
	const statusLine = readme.slice(0, 5).findIndex((l) => l.startsWith("Status:"));
	if (statusLine !== -1 && readme[statusLine].length > MAX_STATUS_CHARS) {
		fail("status-line",
			"README.md",
			statusLine + 1,
			`Status line has ${readme[statusLine].length} characters, max ${MAX_STATUS_CHARS}; keep the program's state and date, and let the index hold each spec's status`,
		);
	}
}

function sectionBodies(lines) {
	const bodies = {};
	let current = null;
	for (const l of lines) {
		const heading = l.match(/^## (.+?)\s*$/);
		if (heading) {
			current = heading[1];
			bodies[current] = [];
		} else if (current) {
			bodies[current].push(l);
		}
	}
	return bodies;
}

function checkEvidence(evidencePath) {
	const bodies = sectionBodies(read(evidencePath));
	for (const section of EVIDENCE_SECTIONS) {
		if (!bodies[section]) fail("task-evidence", evidencePath, 1, `no ## ${section} section`);
		else if (!bodies[section].some((l) => l.trim())) fail("task-evidence", evidencePath, 1, `## ${section} is empty`);
	}
}

function checkReview(file, lines) {
	const review = sectionBodies(lines)["Verification review"];
	if (!review) {
		fail("verification-review", file, 1, `${file} is Done but has no ## Verification review`);
		return;
	}
	for (const field of REVIEW_FIELDS) {
		const value = review.find((l) => l.startsWith(`${field}:`))?.slice(field.length + 1).trim();
		if (!value) fail("verification-review", file, 1, `## Verification review has no ${field}`);
		else if (field === "Result" && value !== "pass") fail("verification-review", file, 1, `## Verification review Result is "${value}", not pass`);
	}
	const reviewer = review.find((l) => l.startsWith("Reviewer:"))?.slice(9).trim() ?? "";
	if (/^self\b/i.test(reviewer) && !review.some((l) => /\bevidence\//.test(l))) {
		fail("verification-review", file, 1, "## Verification review is a self-check but names no evidence file it read");
	}
}

finish();

function finish() {
	if (problems.length) {
		console.log(problems.join("\n"));
		process.exit(1);
	}
	process.exit(0);
}
