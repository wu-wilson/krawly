#!/usr/bin/env bash
# Runs the Krawly proxy and client for local development, until Ctrl+C or either one ends.

set -e
cd "$(dirname "$0")"

for dir in server client; do
  [ -d "$dir/node_modules" ] || (cd "$dir" && npm ci)
done

# `exec` makes each job npm itself, which passes the signal on to the server it runs.
trap 'kill $(jobs -p) 2>/dev/null' EXIT
(cd server && exec npm run dev) &
(cd client && exec npm run dev) &

# Wait for either to end. `wait -n` would do, but macOS comes with bash 3.2.
while [ "$(jobs -pr | wc -l)" -eq 2 ]; do sleep 1; done
