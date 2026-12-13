#!/usr/bin/env bash
# Same fail-closed path for a local checkout and a public Linux runner.
set -euo pipefail
mkdir -p build
node tools/locales.js
git diff --exit-code -- strings.json
git diff --check
for file in web/*.js tests/*.js; do node --check "$file"; done
if grep -nE '[[:blank:]]+$' src/*.gd tests/*.gd web/*.js; then exit 1; fi
if git ls-files | grep -Ei '\.(keystore|jks|pem|p12)$|(^|/)\.env'; then exit 1; fi
for suite in check recovery hints audit_input native garden; do
  timeout 90 godot --headless --script "tests/$suite.gd" 2>&1 | tee "build/$suite.log"
  grep -q '^PASS' "build/$suite.log"
  if grep -q 'ERROR:' "build/$suite.log"; then exit 1; fi
done
node web/build.js
node tests/web.js
node tests/balance.js
node tests/purchase_model.js
node tests/garden.js
node tests/regression.js
