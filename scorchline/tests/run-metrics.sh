#!/bin/sh
# Rebuild the instrumented page and print the numbers.
cd "$(dirname "$0")/.." && node -e "import('./tests/harness.mjs').then(h=>h.testBuild('dist/test.html'))" && node tests/metrics.mjs dist/test.html
