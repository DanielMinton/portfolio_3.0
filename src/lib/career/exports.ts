// Pure builders for the exports in README section 16: LinkedIn markdown, JSON Resume, llms.txt.
// Facts come only from the selectors in select.ts, so private items, attestation refs and metric bases never appear.
import { roleRange } from "./format.ts";
import type { Career } from "./schema.ts";
import {
  allSkills,
  claimsFor,
  jsonResumeProjects,
  links,
  person,
  publicRoles,
  resumeRoles,
  shippedProjects,
} from "./select.ts";

export const SITE_URL = "https://danielminton.com";

export const LINKEDIN_LIMITS = { headline: 220, about: 2600, position: 2000 } as const;
export const LLMS_TXT_MAX_BYTES = 2048;

/** Character count as LinkedIn counts it: code points, not UTF-16 units. */
export function charCount(value: string): number {
  return [...value].length;
}

// LinkedIn

export type LinkedInPosition = {
  title: string;
  org: string;
  location: string;
  range: string;
  description: string;
};

export type LinkedInExport = {
  headline: string;
  about: string;
  positions: LinkedInPosition[];
};

export type LimitViolation = { field: string; length: number; max: number };

export function buildLinkedIn(career: Career): LinkedInExport {
  const me = person(career);
  return {
    headline: `${me.headline} | ${me.subline}`,
    about: me.summary,
    positions: publicRoles(career).map((role) => {
      const bullets = claimsFor(career, role.claims, "public").map((c) => `- ${c.text}`);
      const description = bullets.length > 0 ? `${role.summary}\n\n${bullets.join("\n")}` : role.summary;
      return { title: role.title, org: role.org, location: role.location, range: roleRange(role), description };
    }),
  };
}

export function linkedInViolations(data: LinkedInExport): LimitViolation[] {
  const out: LimitViolation[] = [];
  const check = (field: string, value: string, max: number): void => {
    const length = charCount(value);
    if (length > max) out.push({ field, length, max });
  };
  check("headline", data.headline, LINKEDIN_LIMITS.headline);
  check("about", data.about, LINKEDIN_LIMITS.about);
  for (const p of data.positions) check(`position ${p.title}, ${p.org}`, p.description, LINKEDIN_LIMITS.position);
  return out;
}

export function renderLinkedIn(data: LinkedInExport): string {
  const lines = [
    "# LinkedIn export",
    "",
    "## Headline",
    "",
    data.headline,
    "",
    "## About",
    "",
    data.about,
    "",
    "## Experience",
  ];
  for (const p of data.positions) {
    lines.push("", `### ${p.title}, ${p.org}`, "", `${p.location}`, `${p.range}`, "", p.description);
  }
  return `${lines.join("\n")}\n`;
}

// JSON Resume v1.0.0

/** "San Francisco, CA · Open to remote" to { city, region }. Falls back to the raw string as address. */
function jsonResumeLocation(raw: string): { city?: string; region?: string; address?: string } {
  const place = raw.split(" · ")[0] ?? raw;
  const parts = place.split(",").map((s) => s.trim());
  if (parts.length === 2 && parts[0] && parts[1]) return { city: parts[0], region: parts[1] };
  return { address: raw };
}

export function buildJsonResume(career: Career): Record<string, unknown> {
  const me = person(career);
  const work = resumeRoles(career).map((role) => {
    const entry: Record<string, unknown> = {
      name: role.org,
      position: role.title,
      location: role.location,
      startDate: role.start,
    };
    if (!role.current && role.end !== undefined) entry["endDate"] = role.end; // "TODO" is printed as-is
    entry["summary"] = role.summary;
    entry["highlights"] = claimsFor(career, role.claims, "resume").map((c) => c.text);
    return entry;
  });
  const projects = jsonResumeProjects(career).map((p) => {
    const claimTexts = claimsFor(career, p.claims, "resume").map((c) => c.text);
    return {
      name: p.name,
      description: p.statusLabel ? `${p.oneLiner} (${p.statusLabel})` : p.oneLiner,
      // Claim texts already restate the outcome; fall back to the outcome only when no claim is visible.
      highlights: claimTexts.length > 0 ? claimTexts : [p.outcome],
      keywords: p.stack,
    };
  });
  return {
    $schema: "https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json",
    basics: {
      name: me.name,
      label: me.headline,
      email: me.email,
      url: SITE_URL,
      summary: me.summary,
      location: jsonResumeLocation(me.location),
      profiles: links(career).map((l) => ({ network: l.label, url: l.url })),
    },
    work,
    projects,
    skills: allSkills(career).map((g) => ({ name: g.group, keywords: g.items })),
    meta: { version: "v1.0.0", canonical: `${SITE_URL}/resume.json` },
  };
}

// llms.txt

export function buildLlmsTxt(career: Career): string {
  const me = person(career);
  const lines = [`# ${me.name}`, "", `> ${me.headline}. ${me.subline}`, "", "## Links", ""];
  lines.push(`- Site: ${SITE_URL}`, `- Resume: ${SITE_URL}/resume`, `- JSON Resume: ${SITE_URL}/resume.json`);
  for (const l of links(career)) lines.push(`- ${l.label}: ${l.url}`);
  lines.push("", "## Roles", "");
  for (const r of publicRoles(career)) lines.push(`- ${r.title}, ${r.org} (${roleRange(r)})`);
  lines.push("", "## Projects", "");
  for (const p of shippedProjects(career, "public")) lines.push(`- ${p.name}: ${p.oneLiner}`);
  return `${lines.join("\n")}\n`;
}

export function byteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}
