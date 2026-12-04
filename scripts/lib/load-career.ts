// Shared loader for content/career.yaml. Used by scripts (run with plain node) and Astro pages.
// The path resolves from process.cwd() (the repo root) because Astro bundles this module into build chunks.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "yaml";
import { Career } from "../../src/lib/career/schema.ts";

export const CAREER_PATH = "content/career.yaml";

export function parseCareer(source: string): Career {
  return Career.parse(parse(source));
}

export function loadCareer(path: string = resolve(process.cwd(), CAREER_PATH)): Career {
  return parseCareer(readFileSync(path, "utf8"));
}
