import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { cached, getJson } from "../upstream";
import { READ_ONLY, clip, errorMessage, fail, ok, tokens, type Ctx } from "./shared";

interface FeedEvent {
  id: string;
  title: string;
  organiser: string;
  type: string;
  section: string;
  dates: string | null;
  venue: string | null;
  deadline: string | null;
  summary: string;
  links: { label: string; url: string }[];
  organiserPage: string | null;
  issueDate: string;
  url: string;
}

interface FeedClub {
  slug: string;
  name: string;
  short: string;
  kind: string;
  serves: string;
  intro: string;
  join: string;
  links: { label: string; url: string }[];
  url: string;
  events: { name: string; text: string; when: string | null; href: string | null }[];
}

const HOUR = 3_600_000;
const EVENT_TYPES = ["recruitment", "club event", "partner or NUS event", "committee initiative", "NUSSU event", "welfare", "notice"] as const;

export function filterEvents(events: FeedEvent[], opts: { query?: string; type?: string; announcedSince?: string }): FeedEvent[] {
  const toks = opts.query ? tokens(opts.query) : [];
  return events.filter((e) => {
    if (opts.type && e.type !== opts.type) return false;
    if (opts.announcedSince && e.issueDate < opts.announcedSince) return false;
    if (toks.length === 0) return true;
    const hay = `${e.title} ${e.organiser} ${e.venue ?? ""} ${e.summary} ${e.dates ?? ""}`.toLowerCase();
    return toks.every((t) => hay.includes(t));
  });
}

export function filterClubs(clubs: FeedClub[], opts: { query?: string; kind?: string }): FeedClub[] {
  const toks = opts.query ? tokens(opts.query) : [];
  return clubs.filter((c) => {
    if (opts.kind && c.kind !== opts.kind) return false;
    if (toks.length === 0) return true;
    const hay = `${c.name} ${c.short} ${c.serves} ${c.intro}`.toLowerCase();
    return toks.every((t) => hay.includes(t));
  });
}

export function registerNussu(server: McpServer, ctx: Ctx): void {
  server.registerTool(
    "list_nussu_events",
    {
      title: "List NUSSU and campus events",
      description:
        "Events and notices from NUSSU (the NUS Students' Union) public weekly emails on nussu.net: NUSSU events, club and hall events, recruitment drives, partner and NUS events. Newest issue first, with dates, venue, sign-up links and the page on nussu.net. Dates are as printed in the emails, so check the link for the final word.",
      inputSchema: {
        query: z.string().max(100).optional().describe("Words to look for, e.g. 'camp', 'recruitment', 'Supernova', a club name"),
        type: z.enum(EVENT_TYPES).optional().describe("Only this kind of item"),
        announced_since: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Only items first announced on or after this date (YYYY-MM-DD)"),
        limit: z.number().int().min(1).max(30).optional().describe("Maximum results, default 10"),
      },
      annotations: READ_ONLY,
    },
    async ({ query, type, announced_since, limit }) => {
      try {
        const feed = await cached("nussu:events", HOUR, () => getJson<{ events: FeedEvent[] }>(`${ctx.config.nussuUrl}/data/events.json`, { timeoutMs: 20000 }));
        const hits = filterEvents(feed.events, { query, type, announcedSince: announced_since });
        const max = limit ?? 10;
        return ok({
          totalMatches: hits.length,
          events: hits.slice(0, max).map((e) => ({
            title: e.title,
            organiser: e.organiser,
            type: e.type,
            dates: e.dates,
            venue: e.venue,
            signUpDeadline: e.deadline,
            summary: clip(e.summary, 300),
            links: e.links.slice(0, 3),
            announcedOn: e.issueDate,
            url: e.url,
          })),
          source: "nussu.net, the NUSSU public website",
          notes: ["Events come from NUSSU's weekly emails and are listed as announced."],
        });
      } catch (err) {
        return fail(errorMessage(err));
      }
    },
  );

  server.registerTool(
    "list_nussu_clubs",
    {
      title: "List NUSSU constituent clubs",
      description:
        "The NUSSU constituent clubs (faculty clubs and open clubs) with who each one serves, how to join, links, and optionally the club's own events. Data from nussu.net.",
      inputSchema: {
        query: z.string().max(100).optional().describe("Club name or faculty, e.g. 'computing', 'engineering', 'community service'"),
        kind: z.enum(["faculty club", "open club"]).optional().describe("Faculty clubs match a faculty, open clubs take any student"),
        include_events: z.boolean().optional().describe("Also return each club's own events"),
      },
      annotations: READ_ONLY,
    },
    async ({ query, kind, include_events }) => {
      try {
        const feed = await cached("nussu:clubs", HOUR, () => getJson<{ clubs: FeedClub[] }>(`${ctx.config.nussuUrl}/data/clubs.json`, { timeoutMs: 20000 }));
        const hits = filterClubs(feed.clubs, { query, kind });
        return ok({
          count: hits.length,
          clubs: hits.map((c) => ({
            name: c.name,
            shortName: c.short,
            kind: c.kind,
            serves: c.serves,
            about: clip(c.intro, 400),
            howToJoin: c.join,
            links: c.links,
            url: c.url,
            ...(include_events ? { events: c.events.map((e) => ({ name: e.name, description: clip(e.text, 240), when: e.when, link: e.href })) } : {}),
          })),
          source: "nussu.net, the NUSSU public website",
        });
      } catch (err) {
        return fail(errorMessage(err));
      }
    },
  );
}
