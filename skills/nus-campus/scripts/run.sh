#!/bin/sh
# Run one free local NUS tool with no account: scripts/run.sh <tool> '<json>'
# Tools here: walking_time, academic_week
# Examples:
#   scripts/run.sh walking_time '{"from":"LT17","to":"COM1-0210"}'
#   scripts/run.sh academic_week '{"date":"2025-09-22"}'
set -e
if [ "$#" -lt 1 ]; then
  echo "usage: run.sh <tool> '<json>'   (run: npx -y nus-mcp list)" >&2
  exit 2
fi
exec npx -y nus-mcp run "$@"
