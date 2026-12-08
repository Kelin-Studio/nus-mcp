# Third party notices

nus-mcp is MIT licensed. The free tools in `local/` are written from scratch in this repository. No source code was copied from the projects below. They are listed because their ideas, public data formats or published rules shaped what the tools do.

## Ideas from MIT licensed projects

The projects below are MIT licensed. We read them to decide which student tools are worth building and which edge cases matter. Their licence text is reproduced once at the end of this list, as the MIT licence asks when ideas or portions are reused.

| Project | What it informed |
| --- | --- |
| nus-timetable-optimizer | The idea of searching lesson combinations for a clash free timetable with free days |
| semsync | Comparing weekly lesson patterns to find real clashes, not just same-hour overlaps |
| capulator | How a CAP calculator treats S/U and non-counting grades |
| nus_gpa_insight | Showing what CAP a student still needs to reach a target |
| Sakthi-dev-tech/NUS-GPA-Calculator | The NUS grade point ladder as students use it |
| nusmods | The module data format, the lesson week format, and the academic calendar |

### MIT licence text

```
MIT License

Copyright (c) the respective authors of the projects listed above

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Data

- **NUSMods** (https://nusmods.com). The local tools read the public NUSMods API (`api.nusmods.com/v2`) and the NUSMods venue list. NUSMods data is provided by NUS and the NUSMods maintainers. The tools fetch it live and do not bundle it.
- **Academic calendar.** Semester start dates and week numbering (Recess Week, Reading Week, Examination Weeks) follow the calendar NUS publishes and the rules in the NUSMods source. The tool is a plain rule table in `local/src/calendar.ts`, so check it against the published calendar at the start of each academic year.

## Projects we did not copy from

- Repositories with no licence file were read for ideas at most and none of their code is here.
- GPL licensed projects (`nus-nextbus-data`, `ivy-for-ivle`) were not used. The hosted server calls the live public NUS shuttle gateway directly and writes its own types.

## Dependencies

Runtime dependencies are `@modelcontextprotocol/sdk` (MIT) and `zod` (MIT). Their licences ship with the packages.

## Not affiliated

nus-mcp is an unofficial, free project. It is not affiliated with, endorsed by or sponsored by the National University of Singapore, NUSMods or NUSSU. NUS and NUSSU names and logos belong to their owners and are not used here.
