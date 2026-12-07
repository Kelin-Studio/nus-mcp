---
name: nus-modules
description: Look up NUS modules with the nus-mcp server (NUSMods data). Use when the user asks about an NUS module code or title, prerequisites, preclusions, modular credits, workload, exam dates, which semester a module runs in, or its class timetable and venues.
---

# NUS module lookup

1. If the user gives a title or a topic, call `search_modules` with it (a code prefix such as `CS20` also works, and `semester` or `level` narrow it).
2. Call `get_module` with the exact code. Pass `semester` (1 or 2) only when the user wants the lesson timetable.
3. Quote the prerequisite, preclusion and exam date as returned and link to the NUSMods page in `url`. Do not infer a prerequisite that the text does not state.

Data is for the current academic year as published by NUSMods. If a module is not found, say so and offer `search_modules` rather than guessing a code.
