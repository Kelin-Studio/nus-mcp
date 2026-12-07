#!/usr/bin/env node
// Copy the server source into a Next.js app that hosts it, e.g. nusmaps.com:
//   node server/scripts/sync-to.mjs ../nusmaps.com/src/lib/nus-mcp
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const target = process.argv[2];
if (!target) {
  console.error("usage: sync-to.mjs <target dir>");
  process.exit(1);
}
const src = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const out = resolve(target);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(src, out, { recursive: true, filter: (p) => !p.endsWith("node.ts") });
console.log(`copied ${src} -> ${out}`);
