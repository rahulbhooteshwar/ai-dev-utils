set -e
git init -q repo
cd repo
mkdir -p src docs
echo one > src/a.js
echo doc > docs/x.md
git add -A
git commit -qm base
git tag v0
git mv docs/x.md docs/y.md
echo two > src/a.js
echo scratch > tmp.txt
