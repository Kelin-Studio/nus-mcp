import { z } from "zod";
import type { PrereqTree } from "../types.js";
import { defineTool } from "./define.js";

/** A prerequisite tree after clean-up: every node says what it is, so code can switch on `kind`. */
export type Node =
  | { kind: "module"; code: string }
  | { kind: "all"; children: Node[] }
  | { kind: "any"; children: Node[] }
  | { kind: "nOf"; n: number; children: Node[] };

/** NUSMods writes leaves like "CS1010:D" (minimum grade) or "CS1010%" (any module starting CS1010). */
const cleanCode = (leaf: string) => leaf.split(":")[0]!.trim().toUpperCase();

export function normalise(tree: PrereqTree): Node {
  if (typeof tree === "string") return { kind: "module", code: cleanCode(tree) };
  if ("and" in tree) return { kind: "all", children: tree.and.map(normalise) };
  if ("or" in tree) return { kind: "any", children: tree.or.map(normalise) };
  return { kind: "nOf", n: tree.nOf[0], children: tree.nOf[1].map(normalise) };
}

function hasModule(code: string, done: Set<string>): boolean {
  if (!code.endsWith("%")) return done.has(code);
  const prefix = code.slice(0, -1);
  return [...done].some((d) => d.startsWith(prefix));
}

export interface Evaluation {
  ok: boolean;
  /** A shortest set of modules that would still satisfy the node. Empty when ok. */
  needed: string[];
}

export function evaluate(node: Node, done: Set<string>): Evaluation {
  if (node.kind === "module") return hasModule(node.code, done) ? { ok: true, needed: [] } : { ok: false, needed: [node.code] };

  const results = node.children.map((c) => evaluate(c, done));
  const missing = results.filter((r) => !r.ok).sort((a, b) => a.needed.length - b.needed.length);

  if (node.kind === "all") {
    return missing.length === 0 ? { ok: true, needed: [] } : { ok: false, needed: missing.flatMap((r) => r.needed) };
  }
  if (node.kind === "any") {
    return missing.length < results.length ? { ok: true, needed: [] } : { ok: false, needed: missing[0]?.needed ?? [] };
  }
  const have = results.length - missing.length;
  if (have >= node.n) return { ok: true, needed: [] };
  return { ok: false, needed: missing.slice(0, node.n - have).flatMap((r) => r.needed) };
}

/** Indented text tree. With `done` given, satisfied nodes carry [x] and open ones [ ]. */
export function render(node: Node, done?: Set<string>, depth = 0): string[] {
  const pad = "  ".repeat(depth);
  const mark = (n: Node) => (done ? (evaluate(n, done).ok ? "[x] " : "[ ] ") : "");
  if (node.kind === "module") return [`${pad}${mark(node)}${node.code}`];
  const heading = node.kind === "all" ? "ALL of:" : node.kind === "any" ? "ANY of:" : `AT LEAST ${node.n} of:`;
  return [`${pad}${mark(node)}${heading}`, ...node.children.flatMap((c) => render(c, done, depth + 1))];
}

export const prerequisiteTree = defineTool({
  name: "prerequisite_tree",
  title: "NUS module prerequisite tree",
  description:
    "Show a NUS module's prerequisites as a readable tree, and optionally check them against the modules you have already completed to see what is still missing. Data from NUSMods.",
  openWorld: true,
  shape: {
    moduleCode: z.string().describe("Module code, for example CS2030."),
    completed: z.array(z.string()).optional().describe("Module codes already completed, to check the tree against."),
    acadYear: z.string().optional().describe("Academic year such as 2025/2026. Defaults to the current one."),
  },
  async run({ moduleCode, completed, acadYear }, deps) {
    const mod = await deps.fetchModule(moduleCode, acadYear);
    if (!mod.prereqTree) {
      return { moduleCode: mod.moduleCode, title: mod.title, acadYear: mod.acadYear, prerequisite: "No prerequisites", tree: "No prerequisites" };
    }
    const node = normalise(mod.prereqTree);
    const done = completed ? new Set(completed.map((c) => c.trim().toUpperCase())) : undefined;
    const out: Record<string, unknown> = {
      moduleCode: mod.moduleCode,
      title: mod.title,
      acadYear: mod.acadYear,
      prerequisite: mod.prerequisite ?? "See tree",
      tree: render(node, done).join("\n"),
    };
    if (done) {
      const result = evaluate(node, done);
      out.satisfied = result.ok;
      out.stillNeeded = result.needed;
    }
    return out;
  },
});
