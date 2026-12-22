#!/usr/bin/env sh
# Checks install.sh in a throwaway HOME. Run from anywhere: sh tests/test-install.sh
set -eu
repo=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd -P)
home=$(mktemp -d)
trap 'rm -rf "$home"' EXIT
fail() { echo "FAIL: $*" >&2; exit 1; }
run() { HOME="$home" ORCHESTRATE_CONFIG= sh "$repo/install.sh" "$@"; }

run --config >/dev/null
for s in spec orchestrate; do
	[ "$(readlink "$home/.agents/skills/$s")" = "$repo/skills/$s" ] || fail "$s not linked"
done
[ -f "$home/.config/orchestrate/config.json" ] || fail "config not copied"
echo '{"mine":true}' >"$home/.config/orchestrate/config.json"

run --config | grep -q "ok      $home/.agents/skills/spec" || fail "second run is not idempotent"
grep -q mine "$home/.config/orchestrate/config.json" || fail "existing config overwritten"

# Linked skills resolve their own files, including the cross-skill link and roles.json.
[ -f "$home/.agents/skills/orchestrate/../spec/SKILL.md" ] || fail "orchestrate cannot reach ../spec"
node "$home/.agents/skills/orchestrate/scripts/roles.mjs" --check --config /nonexistent | grep -q "no config" || fail "roles.mjs does not run through the link"

# A real folder with a skill's name is never overwritten.
rm "$home/.agents/skills/spec" && mkdir "$home/.agents/skills/spec"
if run >/dev/null 2>&1; then fail "overwrote a real folder"; fi
[ -d "$home/.agents/skills/spec" ] && [ ! -L "$home/.agents/skills/spec" ] || fail "real folder changed"
rmdir "$home/.agents/skills/spec"

# A link to another checkout is repointed.
ln -s /tmp "$home/.agents/skills/spec"
run | grep -q relink || fail "stale link not repointed"

# --dir links elsewhere, and --uninstall removes only our links.
run --dir "$home/other" >/dev/null
[ -L "$home/other/spec" ] || fail "--dir did not link"
ln -s /tmp "$home/.agents/skills/unrelated"
run --uninstall >/dev/null
[ ! -e "$home/.agents/skills/spec" ] && [ ! -e "$home/.agents/skills/orchestrate" ] || fail "uninstall left links"
[ -L "$home/.agents/skills/unrelated" ] || fail "uninstall removed a foreign link"
echo "install.sh: all checks passed"
