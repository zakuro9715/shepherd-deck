#!/bin/sh
# Runs the development server, along with the tunnel if it is set up. The server goes on if the tunnel fails.

export PORT="${PORT:-8888}"

if [ -f .env.tunnel ]; then
  node --env-file=.env.tunnel scripts/tunnel.ts &
  tunnel=$!
  trap 'kill "$tunnel" 2>/dev/null' EXIT
  # Signals alone would end the shell without the trap above.
  trap 'exit 130' INT
  trap 'exit 143' TERM
  trap 'exit 129' HUP
fi

sh scripts/auto-restart.sh nuxt dev
