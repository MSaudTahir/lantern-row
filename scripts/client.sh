#!/bin/sh
# Runs a client task with whichever package manager invoked us, so a clean checkout builds with
# `bun install` / `bun run build` and with `npm install` / `npm run build` alike, and neither needs
# the other one installed. Usage: sh scripts/client.sh install|build|dev
set -e
task="$1"
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)

case "${npm_config_user_agent:-npm}" in
  bun*)
    if [ "$task" = install ]; then exec bun install --cwd "$root/client"; fi
    exec bun run --cwd "$root/client" "$task"
    ;;
esac

if [ "$task" = install ]; then exec npm --prefix "$root/client" install --no-audit --no-fund; fi
exec npm --prefix "$root/client" run "$task"
