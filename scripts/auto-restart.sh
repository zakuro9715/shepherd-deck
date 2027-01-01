#!/bin/sh

if [ "$#" -eq 0 ]; then
  echo "Usage: $0 <command> [args...]" >&2
  exit 1
fi

while true; do
  "$@"
  code=$?
  case $code in
    0|130|143) exit "$code" ;;
  esac
  echo 'Crashed. Restarting...'
  sleep 1 || exit
done

