// pnpm export:linkedin: writes out/linkedin.md (README section 16). Public items only.
// Exits 1 without writing if any LinkedIn character limit is exceeded.
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  buildLinkedIn,
  charCount,
  LINKEDIN_LIMITS,
  linkedInViolations,
  renderLinkedIn,
} from "../src/lib/career/exports.ts";
import { loadCareer } from "./lib/load-career.ts";

const data = buildLinkedIn(loadCareer());
const violations = linkedInViolations(data);

if (violations.length > 0) {
  for (const v of violations) console.error(`export:linkedin: ${v.field} is ${v.length} characters; max ${v.max}`);
  process.exit(1);
}

const outDir = resolve(process.cwd(), "out");
mkdirSync(outDir, { recursive: true });
const outPath = resolve(outDir, "linkedin.md");
writeFileSync(outPath, renderLinkedIn(data), "utf8");
console.log(
  `export:linkedin: wrote out/linkedin.md (headline ${charCount(data.headline)}/${LINKEDIN_LIMITS.headline}, about ${charCount(data.about)}/${LINKEDIN_LIMITS.about}, ${data.positions.length} positions)`,
);
