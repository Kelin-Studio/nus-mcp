---
name: nus-campus
description: Answer NUS (National University of Singapore) campus questions with the nus-mcp server. Use when the user asks when an NUS shuttle bus (A1, A2, D1, D2, K, P, R1, R2) arrives, where a bus is, whether buses are delayed, where a lecture theatre, canteen, printer or sports facility is, how to walk between two NUS places, or what NUSSU events and clubs there are.
---

# NUS campus helper

The server is unofficial and not affiliated with NUS or NUSSU. Everything is read-only.

## Bus times

1. If you only have a place name, call `list_bus_stops` with a word from it to get the stop code. `get_bus_arrivals` also accepts a name and will say if it is ambiguous.
2. Call `get_bus_arrivals` with the stop. Answer with the route, the minutes to the next one or two buses and the `asOf` time.
3. If the soonest bus is more than an hour away the response says the times are scheduled departures. Tell the user the service is probably not running, do not call them live.
4. For "where is the D1 now", call `get_active_buses` with the route. An empty list means no bus is running on it.
5. For delays or disruptions, call `get_service_announcements`.

## Places and directions

- `search_venues` takes a room code (`LT17`, `COM1-0210`), a name, or a kind of place (`canteen`, `printer`, `gym`). Canteen and sports hours are term-time guides.
- `get_directions_link` only builds a Google Maps or Apple Maps link between two places, each a bus stop, a venue, coordinates or an address. It does not plan the route, so do not describe turn by turn steps.

## Events and clubs

- `list_nussu_events` reads NUSSU's public weekly emails on nussu.net. Dates are as announced: quote them and link to the page.
- `list_nussu_clubs` lists the constituent clubs and how to join.

## Free local tools (no account, no server)

`scripts/run.sh <tool> '<json>'` runs these on the user's machine through `npx -y nus-mcp` (Node 20 or newer):

- `walking_time`: `{"from":"LT17","to":"COM1-0210"}` gives distance and minutes on foot between two venues.
- `academic_week`: `{"date":"2025-09-22"}` gives the NUS academic week (Recess Week, Reading Week, exams). Leave `date` out for today.

For module questions use the `nus-modules` skill.
