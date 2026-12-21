---
description: >-
  Design guidance, red flags and language taste for a design doc's design sections and for code-review strict
  mode. Covers UI, API and service, data, and CLI or library codebases.
---

# Architecture taste

Use this while writing the High-level and Low-level design sections of a design doc, again for the Design review
section, and in strict review mode. Assume the next contributor is an agent that
sees only the files it opened, copies the nearest example, and takes the shortest path that compiles. Prefer the
design where a change that looks right from one file is right for the whole repo.

The general rules and red flags apply to every codebase. Then read the [taste section](#taste-by-kind-of-codebase)
for each kind of code the design touches, and [Taste by language](#taste-by-language) for the diff's language.

## Design discipline

- **Caller's usage first.** Write two or three real call sites before the types, then derive the types from
  them. The usage is the spec. When they disagree, fix the types.
- **Data structures first.** Trace each main access pattern through the proposed structure. If the answer is
  "we'll add a map, index or cache later", the structure is wrong.
- **Deep interfaces.** Prefer a small public interface that hides a lot of behavior, even when the
  implementation gets harder. Keep transport, wire and storage types off the public interface. Parse external
  data into domain types at the boundary.
- **One owner per piece of state.** If two actors might write the same state, ask what happens. If the answer
  isn't "nothing", give each actor its own state and merge where it is read.
- **Invariants in types.** Types that can't be misused beat runtime checks, and runtime checks beat comments.
- **Validate at boundaries, trust types inside.** Business logic is pure functions. The shell around it stays
  thin.
- **One source of truth per invariant.** Derive the rest instead of keeping copies in sync.
- **Idempotent transitions.** Say what happens if an operation runs twice or stops halfway.
- **Short call chains.** If following one flow needs more than three files, flatten it.
- **Subtract first.** List what the design deletes before what it adds. The deleted code is what the next agent
  would otherwise copy.
- **Leave clear local code alone.** Don't add ADTs, branded types, or layers where a plain value is already clear
  and local.
- **Smallest edit within the right design.** Ship the smallest edit that fits; redesign only when the change would
  otherwise add a special case to a shared flow.

## Red flags

Screen every alternative before choosing one, and record the result in the Design review section. A red flag is
a reason to revise or reject the shape.

### Shallow module

A large interface that hides little. Signs: callers coordinate several methods to complete one operation;
options expose internal stages; learning the interface doesn't save the caller from learning the
implementation. A deep module is not a deep call chain: a deep chain scatters understanding across layers.

### Information leakage

Several modules depend on the same internal decision, so changing it needs coordinated edits. Re-exporting
transport or wire types is leakage. Keep storage schemas, framework objects and protocol details private.

### Temporal decomposition

Modules split by execution order (load, validate, transform, save) instead of by the knowledge they own. Each
stage then repeats one representation and its invariants. Group code by what it owns; methods that run at
different times can share a module.

### Pass-through method

A method that forwards the same arguments to another method of the same shape. Remove it, or move the
responsibility to the module that can complete the operation. Keep a forwarding layer only when it adds policy
or adaptation.

### Split ownership

More than one module writes the same state or keeps its own copy. An agent that edits one writer can't see the
others. Give the state one owner; others read it or ask the owner to change it.

### Two ways to do one task

An agent copies whichever way it finds first, so every way keeps gaining callers. Keep one way. Move callers off
the others and delete them in the same change.

### Importable internals

A caller can import a module's internals, so they become part of the interface. Make them unreachable from
outside the module, so that such an import fails the build.

### Hand-synced list

Two or more places list the same items, and adding an item means editing every list. Keep one list and derive
the others. If a list can't be derived, make the build fail when the lists disagree.

### Matched by value

A mapping chosen by how things look rather than what they mean: the nearest color token, the most similar
name, the first match in a list. It passes every check that compares output, and still means the wrong thing,
such as a hover color on a button at rest. Map by meaning first (role, state, contract), and send every pick
made by value to a list the user reviews.

### Swapped by signature

A library, component or service replaced by matching names and types. Callers rely on behavior the types don't
show: defaults, events, key handling, errors, ordering. Observe both in a probe and fill the design's Behavior
parity table before choosing the mapping.

## Taste by kind of codebase

Each section adds what to prefer and what to flag for one kind of code. A design that touches several kinds
reads each of them.

### UI

Prefer:

- The design system's components over local copies or wrappers. A wrapper earns its place by adding behavior the
  design system lacks, not a second API for the same component.
- Colors, spacing and type from the design system's tokens, chosen by role and state (text, background,
  border; at rest, hover, selected), never raw values. Themes then work without extra code.
- One owner for each piece of shared UI state, such as the theme, filters or selection, with one way to change
  it.
- Inputs that keep what the user typed. Parse and validate on submit or blur, not on every keystroke, so
  partial values such as "1." survive.
- Every control reachable and named for keyboard and screen reader users. The design names the keys each one
  takes.
- Every state drawn: loading, empty, error, disabled, focus, hover and open menus.

Flag:

- Styles that name another library's internal class names, or depend on selector order and specificity to win.
- A visible change with no mockup or screenshot in the design.

For Prism and Figma frames, apply the same UX taste principles described here: map choices by meaning and role, keep one source of truth for tokens, and cover every interactive state.

### API and services

Prefer:

- The contract first: request and response shapes, errors and status codes, written from real callers.
- Changes existing callers survive: add fields rather than rename or retype them, mark what is deprecated with
  a date, and add a version only when a break can't be avoided.
- Writes that are safe to retry, keyed by a client request ID or a natural key. The design says what a retry
  does.
- Limits on everything that grows: pagination on lists, timeouts and retries on outbound calls.
- Validation and authorization at the boundary, and one error shape for every endpoint.

Flag:

- Storage or ORM types exposed as the API.
- A breaking change with no list of the callers it breaks.
- Callers that need several calls to finish one task.

### Data and migrations

Prefer:

- Schema changes in stages that each deploy and roll back on their own. The DDL steps and lock safety are in
  Postgres DDL safety guidance for staged, low-lock migrations.
- Backfills that are safe to rerun, run in batches, resume after a failure, and report counts before and
  after.
- Invariants the data must hold kept in the database: not null, unique, foreign keys and check constraints.
- One state column over boolean soup (`is_active`, `is_deleted`, ...): a single status column with a `CHECK` on
  its allowed values.
- `jsonb` only for genuinely unstructured data.
- Read-only queries for research, each with its environment and date.

Flag:

- A migration that can't be undone, with no stated reason.
- A rename or type change done in one step on a table that live code reads.
- Two services that write the same table.

### CLIs, scripts and libraries

Prefer:

- Output for people by default and for scripts on request (`--json`), with exit code 0 only on success and
  documented codes for each failure.
- A dry run by default for anything that writes, and reruns that change nothing the second time.
- A small public surface, with internals that callers can't import.
- For a library, semantic versioning: removing or changing behavior is a major version, listed in the
  changelog.

Flag:

- A flag whose meaning depends on another flag.
- Exit code 0 after a partial failure.
- Secrets or environment values in output or logs.

## Taste by language

The repo's conventions and language version win.

### Java

- Immutable value objects and closed type hierarchies, using the repo's Java version idioms.
- `Optional` as a return type only.
- No blanket `@SuppressWarnings`.

### TypeScript / JavaScript

- Discriminated unions with `never` exhaustiveness checks.
- Parse I/O boundaries with the repo's schema library.
- No `as any`, `@ts-ignore`, or unproven `!`. Plain JS parses at the runtime boundary and uses JSDoc with `checkJs`.

### Python

- Frozen dataclasses, `Literal` or `Enum`, `Protocol`, and Pydantic at boundaries.
- No `dict[str, Any]` bags in core logic.
- A strict type checker.

### Go

- No fake sum types or visitor patterns: use unexported marker methods and validated constructors.
- A mutex guards state; a channel transfers ownership.
- Wrap errors with `%w` for `errors.Is` and `errors.As`, pass `ctx` first, and keep interfaces small and defined by the consumer.
