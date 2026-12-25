#!/bin/sh
# Runs a file with the same JavaScript runtime the user is already using: `bun start` runs the
# server on Bun, `npm start` runs it on Node. Usage: sh scripts/run.sh <file> [args...]
set -e
case "${npm_config_user_agent:-}" in
  bun*) exec bun "$@" ;;
esac
exec node "$@"
