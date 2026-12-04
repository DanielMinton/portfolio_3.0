// Pure selectors over a parsed Career. Every renderer (site, resume, exports) reads facts through here.
// Privacy: nothing returned carries private items, attestation refs or metric bases.
import type { Career } from "./schema.ts";

type Role = Career["roles"][number];
type Project = Career["projects"][number];
type Visibility = Role["visibility"];

/**
 * public = site, llms.txt, LinkedIn export.
 * resume = the /resume page, its PDF and /resume.json. All three are public URLs, so resume items are
 * publicly reachable; they are only kept off the home page, llms.txt and the LinkedIn export.
 */
export type Audience = "public" | "resume";

/** Evidence notes are internal working text (README 7.2) and are never printable. */
export type PrintableEvidence = { kind: "repo" | "url" | "artifact"; ref: string };

export type PrintableClaim = {
  id: string;
  text: string;
  metric?: { value: string };
  evidence: PrintableEvidence[];
};

export type ResumeProject = Project & { statusLabel?: string };

export const RESUME_PROJECTS_MAX = 3;
// README 15.1. Claim rule R10 (scripts/lib/claim-rules.ts) uses the same numbers and reports anything left out.
export const SKILL_GROUPS_MAX = 5;
export const SKILL_ITEMS_MAX = 8;

export function isVisibleTo(visibility: Visibility, audience: Audience): boolean {
  if (visibility === "private") return false;
  return audience === "resume" || visibility === "public";
}

/**
 * Current roles first, then by start month, newest first; ties broken by end month, newest first.
 * An end of "TODO" (date pending) compares as a string, so it sorts as newer than any ISO month.
 */
export function compareRoles(a: Role, b: Role): number {
  if (a.current !== b.current) return a.current ? -1 : 1;
  if (a.start !== b.start) return a.start < b.start ? 1 : -1;
  const aEnd = a.end ?? "";
  const bEnd = b.end ?? "";
  if (aEnd === bEnd) return 0;
  return aEnd < bEnd ? 1 : -1;
}

export function person(career: Career): Career["person"] {
  return career.person;
}

export function links(career: Career): Career["links"] {
  return career.links;
}

export function publicRoles(career: Career): Role[] {
  return career.roles.filter((r) => isVisibleTo(r.visibility, "public")).sort(compareRoles);
}

export function resumeRoles(career: Career): Role[] {
  return career.roles.filter((r) => isVisibleTo(r.visibility, "resume")).sort(compareRoles);
}

/** Claims by id, in the order given. Drops claims the audience may not see and unknown ids. */
export function claimsFor(career: Career, ids: readonly string[], audience: Audience): PrintableClaim[] {
  const out: PrintableClaim[] = [];
  for (const id of ids) {
    const claim = career.claims.find((c) => c.id === id);
    if (!claim || !isVisibleTo(claim.visibility, audience)) continue;
    const printable: PrintableClaim = { id: claim.id, text: claim.text, evidence: [] };
    if (claim.metric) printable.metric = { value: claim.metric.value };
    for (const e of claim.evidence) {
      if (e.kind === "attestation" || e.visibility !== "public") continue;
      printable.evidence.push({ kind: e.kind, ref: e.ref });
    }
    out.push(printable);
  }
  return out;
}

/** Shipped first, then in-progress with a printed label. Never concept, never private. Max 3. */
export function resumeProjects(career: Career): ResumeProject[] {
  const eligible = career.projects.filter((p) => p.visibility !== "private");
  const shipped = eligible.filter((p) => p.status === "shipped");
  const inProgress = eligible
    .filter((p) => p.status === "in-progress")
    .map((p): ResumeProject => ({ ...p, statusLabel: "in progress" }));
  return [...shipped, ...inProgress].slice(0, RESUME_PROJECTS_MAX);
}

export function shippedProjects(career: Career, audience: Audience = "public"): Project[] {
  return career.projects.filter((p) => p.status === "shipped" && isVisibleTo(p.visibility, audience));
}

/** JSON Resume projects: every non-private shipped or in-progress project, no cap (resume.json has no page limit). */
export function jsonResumeProjects(career: Career): ResumeProject[] {
  return career.projects
    .filter((p) => isVisibleTo(p.visibility, "resume") && (p.status === "shipped" || p.status === "in-progress"))
    .map((p) => (p.status === "in-progress" ? { ...p, statusLabel: "in progress" } : p));
}

/** Every skill group, uncapped, for resume.json. /resume and the PDF use resumeSkills(). */
export function allSkills(career: Career): Career["skills"] {
  return career.skills.map((g) => ({ group: g.group, items: [...g.items] }));
}

/** First SKILL_GROUPS_MAX groups, first SKILL_ITEMS_MAX items each. R10 reports what this leaves out. */
export function resumeSkills(career: Career): Career["skills"] {
  return career.skills
    .slice(0, SKILL_GROUPS_MAX)
    .map((g) => ({ group: g.group, items: g.items.slice(0, SKILL_ITEMS_MAX) }));
}
