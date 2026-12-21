set -e
git init -q repo
cd repo
mkdir -p src docs
echo one > src/a.js
echo doc > docs/x.md
git add -A
git commit -qm base
git tag v0
echo two > src/a.js
mkdir -p src/new
echo b > src/new/b.js
git add -A
git commit -qm "task 1.1"
echo readme > README.md
