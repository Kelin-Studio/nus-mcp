import type { z } from "zod";
import type { Deps } from "../types.js";

/**
 * One tool = one file. A tool has a name, a zod input shape and a run function.
 * `run` is pure apart from what it reads through `deps`, so tests pass fixtures.
 * Errors are thrown as ToolError and turned into an error result by the stdio server and the CLI.
 */
export interface ToolDef<S extends z.ZodRawShape = z.ZodRawShape> {
  name: string;
  title: string;
  description: string;
  /** false when the tool never touches the network (pure maths on its input). */
  openWorld: boolean;
  shape: S;
  run(input: z.infer<z.ZodObject<S>>, deps: Deps): unknown | Promise<unknown>;
}

export function defineTool<S extends z.ZodRawShape>(def: ToolDef<S>): ToolDef<S> {
  return def;
}

export class ToolError extends Error {
  constructor(
    message: string,
    readonly extra: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = "ToolError";
  }
}
