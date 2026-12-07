import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { Config } from "../config";

export interface Ctx {
  config: Config;
  now: () => Date;
}

/** Every tool is read-only, touches no account and spends nothing. */
export const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
} as const;

export function ok(data: Record<string, unknown>): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data };
}

export function fail(message: string, extra: Record<string, unknown> = {}): CallToolResult {
  const data = { error: message, ...extra };
  return { isError: true, content: [{ type: "text", text: JSON.stringify(data) }] };
}

/** Lowercase letters and digits only, so "COM 3", "com3" and "Com-3" compare equal. */
export function norm(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

export function tokens(s: string): string[] {
  return s
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

export function stripHtml(s: string): string {
  return s
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function clip(s: string, max: number): string {
  return s.length > max ? `${s.slice(0, max - 3).trimEnd()}...` : s;
}

export function mapsPlaceLink(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
