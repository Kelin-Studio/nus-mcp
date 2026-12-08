#!/bin/sh
# Run one free local NUS tool with no account: scripts/run.sh <tool> '<json>'
# Tools here: timetable_clash_check, timetable_build, prerequisite_tree, exam_ics_export, cap_calculator
# Examples:
#   scripts/run.sh prerequisite_tree '{"moduleCode":"CS2030","completed":["CS1010"]}'
#   scripts/run.sh timetable_build '{"moduleCodes":["CS2030","CS2040","MA1521"],"semester":1,"freeDays":["Friday"]}'
#   scripts/run.sh exam_ics_export '{"moduleCodes":["CS1010","MA1521"],"semester":1}'
set -e
if [ "$#" -lt 1 ]; then
  echo "usage: run.sh <tool> '<json>'   (run: npx -y nus-mcp list)" >&2
  exit 2
fi
exec npx -y nus-mcp run "$@"
