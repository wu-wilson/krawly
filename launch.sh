#!/usr/bin/env bash

set -e
cd "$(dirname "$0")"

for dir in server client; do
  [ -d "$dir/node_modules" ] || (cd "$dir" && npm ci)
done

trap 'kill $(jobs -p) 2>/dev/null' EXIT
(cd server && exec npm run dev) &
(cd client && exec npm run dev) &

# macOS comes with bash 3.2, which has no `wait -n`.
while [ "$(jobs -pr | wc -l)" -eq 2 ]; do sleep 1; done
