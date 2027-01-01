#!/bin/sh
# Runs the development server, along with the tunnel if Tailscale is installed. The server goes on if the tunnel fails.

export PORT="${PORT:-8888}"

if command -v tailscale > /dev/null; then
  node scripts/tunnel.ts &
  tunnel=$!
  trap 'kill "$tunnel" 2>/dev/null' EXIT
  # Signals alone would end the shell without the trap above.
  trap 'exit 130' INT
  trap 'exit 143' TERM
  trap 'exit 129' HUP
fi

sh scripts/auto-restart.sh nuxt dev
