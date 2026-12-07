import { describe, expect, it } from "vitest";
import { normaliseShuttle, resolveStop, type Stop } from "../src/tools/bus";
import { academicYearFor, presentModule, searchList } from "../src/tools/modules";
import { filterClubs, filterEvents } from "../src/tools/nussu";
import { buildDirections, scoreVenues, type Venue } from "../src/tools/venues";
import { rateLimit, resetRateLimit } from "../src/ratelimit";

const stops: Stop[] = [
  { code: "COM3", name: "COM 3", short: "COM 3", lat: 1.29, lng: 103.77 },
  { code: "UTOWN", name: "University Town", short: "UTown", lat: 1.3, lng: 103.77 },
  { code: "KR-MRT", name: "Kent Ridge MRT", short: "KR MRT", lat: 1.29, lng: 103.78 },
  { code: "KRB", name: "Kent Ridge Bus Terminal", short: "KR Bus Terminal", lat: 1.29, lng: 103.77 },
];

describe("bus stops", () => {
  it("matches codes and names loosely", () => {
    expect(resolveStop(stops, "com 3").stop?.code).toBe("COM3");
    expect(resolveStop(stops, "utown").stop?.code).toBe("UTOWN");
    expect(resolveStop(stops, "Kent Ridge MRT").stop?.code).toBe("KR-MRT");
    expect(resolveStop(stops, "krmrt").stop?.code).toBe("KR-MRT");
  });
  it("reports ambiguity instead of guessing", () => {
    const m = resolveStop(stops, "kent ridge");
    expect(m.stop).toBeUndefined();
    expect(m.candidates.length).toBe(2);
  });
});

describe("shuttle normalisation", () => {
  it("reads _etas and caps at three", () => {
    const r = normaliseShuttle({ name: "D2", _etas: [1, 2, 3, 4].map((n) => ({ eta: n * 5, ts: "2026-12-08 07:15:00", plate: "PD1A", px: "-" })) });
    expect(r.route).toBe("D2");
    expect(r.arrivals).toHaveLength(3);
    expect(r.arrivals[0]).toMatchObject({ minutes: 5, vehiclePlate: "PD1A", crowding: null });
  });
  it("falls back to arrivalTime and understands Arr", () => {
    const r = normaliseShuttle({ name: "A1", arrivalTime: "Arr", nextArrivalTime: "6", passengers: "Low" });
    expect(r.arrivals.map((a) => a.minutes)).toEqual([0, 6]);
    expect(r.arrivals[0]?.crowding).toBe("Low");
  });
});

const venues: Venue[] = [
  { id: "room-lt17", name: "Lecture Theatre 17 (LT17)", code: "LT17", category: "lecture-room", detail: "lecture-room", building: "LT17", lat: 1.29, lng: 103.77 },
  { id: "room-com1-0210", name: "Seminar Room (COM1-0210)", code: "COM1-0210", category: "lecture-room", detail: "lecture-room", building: "COM1", lat: 1.29, lng: 103.77 },
  { id: "canteen-frontier", name: "Frontier", category: "canteen", detail: "canteen", building: "Faculty of Science", lat: 1.29, lng: 103.78, details: "halal stalls" },
  { id: "printer-e1", name: "Printer, E1 Level 6", category: "printer", detail: "printer", building: "E1", lat: 1.29, lng: 103.77 },
];

describe("venue search", () => {
  it("finds a room by code", () => expect(scoreVenues(venues, "lt17", "any")[0]?.venue.id).toBe("room-lt17"));
  it("understands kinds of place", () => {
    expect(scoreVenues(venues, "where to eat", "any")).toHaveLength(0);
    expect(scoreVenues(venues, "food", "any")[0]?.venue.id).toBe("canteen-frontier");
    expect(scoreVenues(venues, "printing E1", "any")[0]?.venue.id).toBe("printer-e1");
  });
  it("respects category", () => expect(scoreVenues(venues, "frontier", "printer")).toHaveLength(0));
});

describe("directions", () => {
  it("builds map links", () => {
    const l = buildDirections({ label: "A", lat: 1.1, lng: 103.1, matchedAs: "coordinates" }, { label: "Raffles Place", matchedAs: "text" }, "transit");
    expect(l.googleMaps).toContain("origin=1.1%2C103.1");
    expect(l.googleMaps).toContain("destination=Raffles%20Place%2C%20Singapore");
    expect(l.googleMaps).toContain("travelmode=transit");
    expect(l.appleMaps).toContain("dirflg=r");
  });
});

describe("modules", () => {
  const list = [
    { moduleCode: "CS1010", title: "Programming Methodology", semesters: [1, 2] },
    { moduleCode: "CS2030", title: "Programming Methodology II", semesters: [1, 2] },
    { moduleCode: "CS3243", title: "Introduction to Artificial Intelligence", semesters: [1] },
    { moduleCode: "MA1521", title: "Calculus for Computing", semesters: [2] },
  ];
  it("ranks exact code first, then prefix, then title words", () => {
    expect(searchList(list, "cs1010")[0]?.moduleCode).toBe("CS1010");
    expect(searchList(list, "CS2").map((m) => m.moduleCode)).toEqual(["CS2030"]);
    expect(searchList(list, "programming methodology").map((m) => m.moduleCode)).toEqual(["CS1010", "CS2030"]);
    expect(searchList(list, "intelligence", 2)).toHaveLength(0);
  });
  it("filters by level", () => expect(searchList(list, "cs", undefined, 3000).map((m) => m.moduleCode)).toEqual(["CS3243"]));
  it("picks the academic year from the date", () => {
    expect(academicYearFor(new Date("2026-12-08"))).toBe("2026-2027");
    expect(academicYearFor(new Date("2027-03-01"))).toBe("2026-2027");
    expect(academicYearFor(new Date("2027-08-02"))).toBe("2027-2028");
  });
  it("trims a module and only adds lessons for the asked semester", () => {
    const raw = {
      moduleCode: "CS1010",
      title: "Programming Methodology",
      moduleCredit: "4",
      workload: [2, 1, 1, 3, 3],
      semesterData: [
        { semester: 1, examDate: "2026-11-27T09:00:00.000Z", examDuration: 120, timetable: [{ classNo: "1", lessonType: "Lecture", day: "Monday", startTime: "1000", endTime: "1200", venue: "LT27" }] },
        { semester: 2, timetable: [] },
      ],
    };
    const m = presentModule(raw, "2026-2027", 1);
    expect(m.moduleCredits).toBe(4);
    expect(m.workloadHoursPerWeek).toMatchObject({ lecture: 2, selfStudy: 3 });
    expect((m.semesters[0] as { lessons?: unknown[] }).lessons).toHaveLength(1);
    expect((m.semesters[1] as { lessons?: unknown[] }).lessons).toBeUndefined();
  });
});

describe("nussu filters", () => {
  const events = [
    { id: "1", title: "Union Camp sign-ups", organiser: "NUSSU", type: "NUSSU event", section: "nussu", dates: null, venue: null, deadline: null, summary: "Join the camp", links: [], organiserPage: null, issueDate: "2026-11-23", url: "u" },
    { id: "2", title: "Charity run", organiser: "Business Club", type: "club event", section: "clubs", dates: "1 Dec", venue: "Field", deadline: null, summary: "Run for charity", links: [], organiserPage: null, issueDate: "2026-09-01", url: "u" },
  ];
  it("filters events", () => {
    expect(filterEvents(events, { query: "camp" })).toHaveLength(1);
    expect(filterEvents(events, { type: "club event" })[0]?.id).toBe("2");
    expect(filterEvents(events, { announcedSince: "2026-10-01" })).toHaveLength(1);
  });
  it("filters clubs", () => {
    const clubs = [{ slug: "a", name: "Arts Club", short: "FASS Club", kind: "faculty club", serves: "FASS students", intro: "", join: "", links: [], url: "", events: [] }];
    expect(filterClubs(clubs, { query: "fass" })).toHaveLength(1);
    expect(filterClubs(clubs, { kind: "open club" })).toHaveLength(0);
  });
});

describe("rate limit", () => {
  it("blocks after the limit and reports a wait", () => {
    resetRateLimit();
    for (let i = 0; i < 3; i++) expect(rateLimit("ip", 3, 60_000, 1000 + i)).toBe(0);
    expect(rateLimit("ip", 3, 60_000, 1500)).toBeGreaterThan(0);
    expect(rateLimit("ip", 3, 60_000, 1000 + 61_000)).toBe(0);
  });
});
