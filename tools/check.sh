#!/usr/bin/env bash
# One local gate for both clients. Needs node and godot (4.7) on PATH.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build
for f in web/*.js tests/*.js tools/*.js; do node --check "$f"; done
node tests/engine.js
node tests/parity.js
node tools/i18n.js
node web/build.js
git diff --exit-code -- preview/Picnic.html || { echo "preview/Picnic.html is stale: commit the rebuilt file"; exit 1; }
godot --headless --import >/dev/null 2>&1 || true
for f in src/*.gd; do
  godot --headless --check-only --script "$f" 2>&1 | tee build/check.log
  if grep -q "SCRIPT ERROR" build/check.log; then exit 1; fi
done
godot --headless --script tests/parity.gd 2>&1 | tee build/parity.log
grep -q '^PASS parity' build/parity.log
echo "ALL CHECKS PASSED"
