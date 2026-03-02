#!/bin/sh
set -eu

LOCKFILE="package-lock.json"
HASHFILE="node_modules/.package-lock.sha256"

if [ ! -f "$LOCKFILE" ]; then
  echo "No $LOCKFILE found; skipping dependency sync."
  exit 0
fi

CURRENT_HASH="$(sha256sum "$LOCKFILE" | awk '{print $1}')"
STORED_HASH=""

if [ -f "$HASHFILE" ]; then
  STORED_HASH="$(cat "$HASHFILE")"
fi

if [ ! -d "node_modules" ] || [ "$CURRENT_HASH" != "$STORED_HASH" ]; then
  echo "Dependencies are out of sync with $LOCKFILE. Running npm ci..."
  npm ci
  mkdir -p node_modules
  printf "%s" "$CURRENT_HASH" > "$HASHFILE"
  echo "Dependency sync complete."
else
  echo "Dependencies are already in sync."
fi
