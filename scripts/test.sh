#!/bin/sh
# The engine tests are plain node:test files; Bun's runner understands them too, so each package
# manager runs them with its own runtime.
set -e
case "${npm_config_user_agent:-}" in
  bun*) exec bun test ;;
esac
exec node --test test/
