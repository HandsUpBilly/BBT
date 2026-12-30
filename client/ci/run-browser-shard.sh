#!/usr/bin/env bash
set -euo pipefail

# Keep each Playwright invocation's diagnostics and blob when a runner is reused.
project=${1%:*}
shard=${1#*:}
results="shard-results/$project-${shard/\//-}"
export PLAYWRIGHT_BLOB_OUTPUT_DIR="$PWD/$results/blob-report"
exec npm run test:e2e:full -- --project="$project" --shard="$shard" \
  --workers="$WORKERS" --output="$results/test-results"
