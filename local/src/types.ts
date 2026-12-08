/** Shapes of the NUSMods data these tools read. Only the fields we use are typed. */

export interface WeekRange {
  start: string; // ISO date, e.g. "2026-01-12"
  end: string;
  weekInterval?: number; // default 1
  weeks?: number[]; // optional explicit week numbers inside the range
}

export interface Lesson {
  classNo: string;
  startTime: string; // "0900"
  endTime: string; // "1000"
  weeks: number[] | WeekRange;
  venue: string;
  day: string; // "Monday"
  lessonType: string; // "Lecture", "Tutorial", "Laboratory"...
  size?: number;
}

export interface SemesterData {
  semester: number; // 1, 2, 3 (Special Term I), 4 (Special Term II)
  timetable?: Lesson[];
  examDate?: string; // ISO UTC, e.g. "2026-04-28T09:00:00.000Z"
  examDuration?: number; // minutes
}

/** A prerequisite tree as NUSMods publishes it: a code string or a boolean node. */
export type PrereqTree = string | { and: PrereqTree[] } | { or: PrereqTree[] } | { nOf: [number, PrereqTree[]] };

export interface ModuleData {
  acadYear: string; // "2025/2026"
  moduleCode: string;
  title: string;
  moduleCredit?: string;
  prerequisite?: string;
  prereqTree?: PrereqTree;
  semesterData: SemesterData[];
}

export interface Venue {
  roomName?: string;
  location?: { x?: number; y?: number }; // x is longitude, y is latitude
}

export type VenueMap = Record<string, Venue>;

/** Everything a tool needs from the outside world, so tests can pass fixtures. */
export interface Deps {
  fetchModule(code: string, acadYear?: string): Promise<ModuleData>;
  fetchVenues(): Promise<VenueMap>;
  now(): Date;
}
