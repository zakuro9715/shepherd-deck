#!/bin/sh
# Runs the development server and keeps the machine awake, along with the tunnel if Tailscale is installed. The server
# goes on if the others fail.

export PORT="${PORT:-8888}"

node scripts/keepAwake.ts &
helpers=$!
if command -v tailscale > /dev/null; then
  node scripts/tunnel.ts &
  helpers="$helpers $!"
fi
# shellcheck disable=SC2086 -- a list of process ids
trap 'kill $helpers 2>/dev/null' EXIT
# Signals alone would end the shell without the trap above.
trap 'exit 130' INT
trap 'exit 143' TERM
trap 'exit 129' HUP

sh scripts/auto-restart.sh nuxt dev
