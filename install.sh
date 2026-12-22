#!/usr/bin/env sh
# Links this repo's skills into an agent skills folder, so `git pull` updates them in place.
#
#   ./install.sh                 link every skill into ~/.agents/skills
#   ./install.sh --dir <folder>  link into another skills folder (repeatable), e.g. ~/.claude/skills
#   ./install.sh --config        also copy config/orchestrate.example.json to ~/.config/orchestrate/config.json
#                                when that file does not exist yet
#   ./install.sh --uninstall     remove the links this script made (only links that point into this repo)
#
# An existing folder or file with a skill's name is never overwritten: it is skipped with a warning and the
# script exits 1.
set -eu

repo=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd -P)
dirs=""
uninstall=0
config=0

while [ $# -gt 0 ]; do
	case "$1" in
		--dir)
			[ $# -ge 2 ] || { echo "--dir needs a folder" >&2; exit 2; }
			dirs="$dirs
$2"
			shift 2
			;;
		--config) config=1; shift ;;
		--uninstall) uninstall=1; shift ;;
		-h|--help) sed -n '2,11p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
		*) echo "unknown option: $1 (see --help)" >&2; exit 2 ;;
	esac
done
[ -n "$dirs" ] || dirs="$HOME/.agents/skills"

status=0
echo "$dirs" | while IFS= read -r dir; do
	[ -n "$dir" ] || continue
	mkdir -p "$dir"
	for src in "$repo"/skills/*/; do
		src=${src%/}
		name=$(basename "$src")
		dest="$dir/$name"
		if [ "$uninstall" = 1 ]; then
			if [ -L "$dest" ] && [ "$(readlink "$dest")" = "$src" ]; then
				rm "$dest"
				echo "removed $dest"
			fi
			continue
		fi
		if [ -L "$dest" ]; then
			if [ "$(readlink "$dest")" = "$src" ]; then
				echo "ok      $dest"
				continue
			fi
			# A link to somewhere else, such as an older checkout: repoint it.
			rm "$dest"
			echo "relink  $dest (was a link to another checkout)"
		elif [ -e "$dest" ]; then
			echo "skip    $dest exists and is not a link; move it away and rerun" >&2
			status=1
			continue
		fi
		ln -s "$src" "$dest"
		echo "linked  $dest -> $src"
	done
	exit $status
done || status=1

if [ "$config" = 1 ] && [ "$uninstall" = 0 ]; then
	cfg="${ORCHESTRATE_CONFIG:-$HOME/.config/orchestrate/config.json}"
	if [ -e "$cfg" ]; then
		echo "ok      $cfg already exists, left as is"
	else
		mkdir -p "$(dirname "$cfg")"
		cp "$repo/config/orchestrate.example.json" "$cfg"
		echo "copied  $cfg (replace the example models before use)"
	fi
fi

exit $status
