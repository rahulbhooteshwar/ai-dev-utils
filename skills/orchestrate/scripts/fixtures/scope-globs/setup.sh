set -e
git init -q repo
cd repo
echo base > README.md
git add -A
git commit -qm base
git tag v0
mkdir -p src/deep docs "src/übung"
echo a > src/a.js
echo a > src/deep/a.js
echo x > src/xa.js
echo n > "docs/my notes.md"
echo u > "src/übung/start.js"
git add -A
git commit -qm "task 1.1"
git mv "docs/my notes.md" "docs/my plan.md"
echo y > "other dir.txt"
