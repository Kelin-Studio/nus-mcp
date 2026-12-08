---
name: nus-modules
description: Look up NUS modules with the nus-mcp server (NUSMods data). Use when the user asks about an NUS module code or title, prerequisites, preclusions, modular credits, workload, exam dates, which semester a module runs in, or its class timetable and venues.
---

# NUS module lookup

1. If the user gives a title or a topic, call `search_modules` with it (a code prefix such as `CS20` also works, and `semester` or `level` narrow it).
2. Call `get_module` with the exact code. Pass `semester` (1 or 2) only when the user wants the lesson timetable.
3. Quote the prerequisite, preclusion and exam date as returned and link to the NUSMods page in `url`. Do not infer a prerequisite that the text does not state.

## Free local tools (no account, no server)

When the hosted tools are not connected, `scripts/run.sh <tool> '<json>'` runs the same checks on the user's machine through `npx -y nus-mcp` (Node 20 or newer; only NUSMods is contacted):

- `timetable_clash_check`: `{"selections":[{"moduleCode":"CS2030","lessons":[{"lessonType":"Lecture","classNo":"1"}]}],"semester":1}`. Reports real clashes with the first shared date.
- `timetable_build`: `{"moduleCodes":["CS2030","CS2040"],"semester":1,"freeDays":["Friday"]}`. Returns up to three clash free timetables.
- `prerequisite_tree`: `{"moduleCode":"CS2030","completed":["CS1010"]}`.
- `exam_ics_export`: `{"moduleCodes":["CS1010","MA1521"],"semester":1}`. Returns an `.ics` file body.
- `cap_calculator`: `{"modules":[{"grade":"A","credits":4},{"grade":"B+","credits":4}]}`.

Data is for the current academic year as published by NUSMods. If a module is not found, say so and offer `search_modules` rather than guessing a code.
