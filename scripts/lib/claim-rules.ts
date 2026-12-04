// Pure rule logic for the claim check (README section 8). No fs, no process.env, no global fetch:
// the CLI (scripts/check-claims.ts) gathers files, env and fetch and passes them in, so tests can too.
// Inputs are typed loosely on purpose: rules must catch data the zod schema would also reject.
// Privacy: findings name ids and paths only. They never echo field values or denylist terms.

export type Level = "error" | "warning";
export type RuleId = "R1" | "R2" | "R3" | "R4" | "R5" | "R6" | "R7" | "R8" | "R9" | "R10";
export type Finding = { rule: RuleId; level: Level; where: string; message: string };

export type EvidenceInput = { kind?: string; ref?: string; note?: string; visibility?: string };
export type ClaimInput = {
  id?: string;
  text?: string;
  metric?: { value?: string; basis?: string };
  evidence?: EvidenceInput[];
  visibility?: string;
};
export type RoleInput = {
  id?: string;
  start?: string;
  end?: string;
  current?: boolean;
  employment?: string;
  claims?: string[];
  visibility?: string;
  [key: string]: unknown;
};
export type ProjectInput = {
  slug?: string;
  status?: string;
  claims?: string[];
  caseStudy?: boolean;
  visibility?: string;
  [key: string]: unknown;
};
export type CareerInput = {
  person?: Record<string, unknown>;
  roles?: RoleInput[];
  projects?: ProjectInput[];
  claims?: ClaimInput[];
  skills?: unknown[];
  links?: unknown[];
};

export type TextFile = { path: string; content: string };
export type CheckEnv = { ci?: string | undefined; branch?: string | undefined };
export type FetchLike = (
  url: string,
  init: { method: string; redirect: "follow"; signal?: AbortSignal },
) => Promise<{ status: number }>;

const ISO_MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const EM_DASH = "\u2014";
export const BANNED_WORDS = [
  "passionate",
  "leverage",
  "synergy",
  "cutting-edge",
  "rockstar",
  "ninja",
  "seamless",
  "world-class",
];
const TODO = /\bTODO\b/;

const vis = (v: string | undefined): string => v ?? "public";
const isCiMain = (env: CheckEnv): boolean => env.ci === "true" && env.branch === "main";

/** R1: every claim has at least one evidence item. */
export function r1Evidence(career: CareerInput): Finding[] {
  const out: Finding[] = [];
  for (const c of career.claims ?? []) {
    if (!c.evidence || c.evidence.length === 0) {
      out.push({ rule: "R1", level: "error", where: `claims.${c.id}`, message: "claim has no evidence" });
    }
  }
  return out;
}

/** The repo and url evidence R2 checks, deduplicated by ref. */
export function r2Targets(career: CareerInput): { where: string; url: string }[] {
  const seen = new Set<string>();
  const out: { where: string; url: string }[] = [];
  for (const c of career.claims ?? []) {
    (c.evidence ?? []).forEach((e, i) => {
      if ((e.kind === "repo" || e.kind === "url") && e.ref && !seen.has(e.ref)) {
        seen.add(e.ref);
        out.push({ where: `claims.${c.id}.evidence[${i}]`, url: e.ref });
      }
    });
  }
  return out;
}

/** R2: every repo and url evidence returns HTTP 200 (HEAD, then GET on 405, redirects followed). Error in CI. */
export async function r2Reachable(
  career: CareerInput,
  fetchFn: FetchLike,
  env: CheckEnv,
  timeoutMs = 10000,
): Promise<Finding[]> {
  const level: Level = env.ci === "true" ? "error" : "warning";
  const out: Finding[] = [];
  for (const t of r2Targets(career)) {
    let status: number | string;
    try {
      let res = await fetchFn(t.url, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(timeoutMs) });
      if (res.status === 405) {
        res = await fetchFn(t.url, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(timeoutMs) });
      }
      status = res.status;
    } catch (err) {
      status = err instanceof Error ? err.name : "network error";
    }
    if (status !== 200) {
      out.push({ rule: "R2", level, where: t.where, message: `${t.url} returned ${status}, expected 200` });
    }
  }
  return out;
}

/** R3: a shipped project has at least one public repo, url or artifact evidence through its claims. */
export function r3ShippedEvidence(career: CareerInput): Finding[] {
  const out: Finding[] = [];
  const claims = new Map((career.claims ?? []).map((c) => [c.id, c]));
  for (const p of career.projects ?? []) {
    if (p.status !== "shipped") continue;
    const ok = (p.claims ?? []).some((id) =>
      (claims.get(id)?.evidence ?? []).some(
        (e) => (e.kind === "repo" || e.kind === "url" || e.kind === "artifact") && vis(e.visibility) === "public",
      ),
    );
    if (!ok) {
      out.push({
        rule: "R3",
        level: "error",
        where: `projects.${p.slug}`,
        message: "shipped project has no public repo, url or artifact evidence",
      });
    }
  }
  return out;
}

/** R4: a metric has a basis of 10+ characters that does not start with TODO. */
export function r4MetricBasis(career: CareerInput): Finding[] {
  const out: Finding[] = [];
  for (const c of career.claims ?? []) {
    if (!c.metric) continue;
    const basis = (c.metric.basis ?? "").trim();
    if (basis.length < 10 || basis.startsWith("TODO")) {
      out.push({
        rule: "R4",
        level: "error",
        where: `claims.${c.id}.metric.basis`,
        message: "metric basis must be 10 or more characters and not start with TODO",
      });
    }
  }
  return out;
}

/** Parses a comma-separated denylist. Trims and drops empty terms. */
export function parseDenylist(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
}

/** R5: no denylisted term in the given files (case-insensitive). Reports the term index, never the term. */
export function r5Denylist(files: readonly TextFile[], terms: readonly string[]): Finding[] {
  const out: Finding[] = [];
  const lowered = terms.map((t) => t.toLowerCase());
  for (const f of files) {
    const text = f.content.toLowerCase();
    lowered.forEach((term, i) => {
      if (term && text.includes(term)) {
        out.push({ rule: "R5", level: "error", where: f.path, message: `contains denylist term #${i + 1}` });
      }
    });
  }
  return out;
}

/** R6: ISO month format; end after start; at most one current full-time role. end "TODO" is left to R9. */
export function r6RoleDates(career: CareerInput): Finding[] {
  const out: Finding[] = [];
  const err = (where: string, message: string) => out.push({ rule: "R6", level: "error", where, message });
  let currentFullTime = 0;
  for (const r of career.roles ?? []) {
    const where = `roles.${r.id}`;
    const startOk = typeof r.start === "string" && ISO_MONTH.test(r.start);
    if (!startOk) err(`${where}.start`, "start is not an ISO month (YYYY-MM)");
    const end = r.end;
    if (end !== undefined && end !== "TODO") {
      if (!ISO_MONTH.test(end)) err(`${where}.end`, "end is not an ISO month (YYYY-MM)");
      else if (startOk && r.start && end <= r.start) err(`${where}.end`, "end is not after start");
    }
    if (r.current === true && r.employment === "full-time") currentFullTime += 1;
  }
  if (currentFullTime > 1)
    err("roles", `${currentFullTime} roles have current: true with employment: full-time (max 1)`);
  return out;
}

/** R7: referenced claim ids exist; caseStudy projects have an MDX file; no orphaned MDX files. */
export function r7References(career: CareerInput, mdxSlugs: readonly string[]): Finding[] {
  const out: Finding[] = [];
  const err = (where: string, message: string) => out.push({ rule: "R7", level: "error", where, message });
  const ids = new Set((career.claims ?? []).map((c) => c.id));
  for (const r of career.roles ?? []) {
    for (const id of r.claims ?? []) if (!ids.has(id)) err(`roles.${r.id}.claims`, `unknown claim id ${id}`);
  }
  const caseStudies = new Set<string>();
  for (const p of career.projects ?? []) {
    for (const id of p.claims ?? []) if (!ids.has(id)) err(`projects.${p.slug}.claims`, `unknown claim id ${id}`);
    if (p.caseStudy === true && p.slug) {
      caseStudies.add(p.slug);
      if (!mdxSlugs.includes(p.slug))
        err(`projects.${p.slug}`, `caseStudy is true but content/projects/${p.slug}.mdx is missing`);
    }
  }
  for (const slug of mdxSlugs) {
    if (!caseStudies.has(slug))
      err(`content/projects/${slug}.mdx`, "orphaned MDX file: no project with this slug and caseStudy: true");
  }
  return out;
}

/** R8: no em dash and no banned words in the given files. */
export function r8Voice(files: readonly TextFile[]): Finding[] {
  const out: Finding[] = [];
  const banned = new RegExp(`\\b(${BANNED_WORDS.join("|")})\\b`, "gi");
  for (const f of files) {
    const lines = f.content.split("\n");
    lines.forEach((line, i) => {
      if (line.includes(EM_DASH)) {
        out.push({ rule: "R8", level: "error", where: `${f.path}:${i + 1}`, message: "contains an em dash (U+2014)" });
      }
      for (const m of line.matchAll(banned)) {
        out.push({
          rule: "R8",
          level: "error",
          where: `${f.path}:${i + 1}`,
          message: `banned word "${m[0].toLowerCase()}"`,
        });
      }
    });
  }
  return out;
}

function walkTodo(value: unknown, path: string, hits: string[]): void {
  if (typeof value === "string") {
    if (TODO.test(value)) hits.push(path);
  } else if (Array.isArray(value)) {
    value.forEach((v, i) => {
      walkTodo(v, `${path}[${i}]`, hits);
    });
  } else if (value && typeof value === "object") {
    const rec = value as Record<string, unknown>;
    if (rec["visibility"] === "private") return;
    for (const [k, v] of Object.entries(rec)) walkTodo(v, `${path}.${k}`, hits);
  }
}

/** R9: TODO left in any public or resume field. Private items (and private evidence) are skipped. Error in CI on main. */
export function r9Todos(career: CareerInput, env: CheckEnv): Finding[] {
  const level: Level = isCiMain(env) ? "error" : "warning";
  const hits: string[] = [];
  walkTodo(career.person, "person", hits);
  for (const r of career.roles ?? []) walkTodo(r, `roles.${r.id}`, hits);
  for (const p of career.projects ?? []) walkTodo(p, `projects.${p.slug}`, hits);
  for (const c of career.claims ?? []) walkTodo(c, `claims.${c.id}`, hits);
  walkTodo(career.skills, "skills", hits);
  walkTodo(career.links, "links", hits);
  return hits.map((where) => ({ rule: "R9", level, where, message: "TODO left in a public or resume field" }));
}

/** Resume caps from README 15.1. Kept in step with SKILL_GROUPS_MAX and SKILL_ITEMS_MAX in select.ts. */
export const RESUME_SKILL_GROUPS_MAX = 5;
export const RESUME_SKILL_ITEMS_MAX = 8;

/**
 * R10: skills fit the resume caps (max 5 groups, max 8 items each). /resume and the PDF print only what fits,
 * so anything past a cap is left out; this rule names it so Daniel decides what to merge or cut in career.yaml.
 * Same level policy as R9: error in CI on main, warning elsewhere.
 */
export function r10ResumeSkills(career: CareerInput, env: CheckEnv): Finding[] {
  const level: Level = isCiMain(env) ? "error" : "warning";
  const out: Finding[] = [];
  const groups = (career.skills ?? []) as { group?: string; items?: unknown[] }[];
  if (groups.length > RESUME_SKILL_GROUPS_MAX) {
    const dropped = groups.slice(RESUME_SKILL_GROUPS_MAX).map((g) => g.group ?? "?");
    out.push({
      rule: "R10",
      level,
      where: "skills",
      message: `${groups.length} groups, the resume prints the first ${RESUME_SKILL_GROUPS_MAX}; left out of /resume and the PDF: ${dropped.join(", ")}`,
    });
  }
  groups.forEach((g, i) => {
    const n = g.items?.length ?? 0;
    if (n > RESUME_SKILL_ITEMS_MAX) {
      out.push({
        rule: "R10",
        level,
        where: `skills[${i}]`,
        message: `group ${g.group ?? "?"} has ${n} items, the resume prints the first ${RESUME_SKILL_ITEMS_MAX}`,
      });
    }
  });
  return out;
}

export type SyncInputs = {
  career: CareerInput;
  mdxSlugs: readonly string[];
  denylistFiles: readonly TextFile[];
  voiceFiles: readonly TextFile[];
  denylist: readonly string[];
  env: CheckEnv;
};

/** Every rule except R2 (network), in table order. */
export function runSyncRules(i: SyncInputs): Finding[] {
  return [
    ...r1Evidence(i.career),
    ...r3ShippedEvidence(i.career),
    ...r4MetricBasis(i.career),
    ...r5Denylist(i.denylistFiles, i.denylist),
    ...r6RoleDates(i.career),
    ...r7References(i.career, i.mdxSlugs),
    ...r8Voice(i.voiceFiles),
    ...r9Todos(i.career, i.env),
    ...r10ResumeSkills(i.career, i.env),
  ];
}
