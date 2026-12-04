import { describe, expect, it } from "vitest";
import { RESUME_SKILL_GROUPS_MAX, RESUME_SKILL_ITEMS_MAX } from "../../scripts/lib/claim-rules.ts";
import { loadCareer } from "../../scripts/lib/load-career.ts";
import { formatMonth, formatRange, roleRange } from "../../src/lib/career/format.ts";
import type { Career } from "../../src/lib/career/schema.ts";
import {
  allSkills,
  claimsFor,
  compareRoles,
  jsonResumeProjects,
  publicRoles,
  RESUME_PROJECTS_MAX,
  resumeProjects,
  resumeRoles,
  resumeSkills,
  SKILL_GROUPS_MAX,
  SKILL_ITEMS_MAX,
  shippedProjects,
} from "../../src/lib/career/select.ts";

type Role = Career["roles"][number];
type Project = Career["projects"][number];
type Claim = Career["claims"][number];

const ATTESTATION_REF = /att-\d+/;

function role(id: string, over: Partial<Role>): Role {
  return {
    id,
    org: "Org",
    title: "Title",
    location: "City",
    employment: "contract",
    start: "2020-01",
    end: "2021-01",
    current: false,
    summary: "Summary.",
    claims: [],
    visibility: "public",
    ...over,
  };
}

function project(slug: string, over: Partial<Project>): Project {
  return {
    slug,
    name: slug,
    oneLiner: "One liner",
    status: "shipped",
    stack: [],
    outcome: "Outcome.",
    claims: [],
    caseStudy: false,
    visibility: "public",
    ...over,
  };
}

function claim(id: string, over: Partial<Claim>): Claim {
  return {
    id,
    text: `Text of ${id}.`,
    evidence: [{ kind: "url", ref: "https://example.com/", visibility: "public" }],
    visibility: "public",
    ...over,
  };
}

function fixture(over: Partial<Career>): Career {
  return {
    person: {
      name: "Fixture",
      headline: "Headline",
      subline: "Subline",
      location: "City",
      email: "fixture@example.com",
      summary: "Summary.",
    },
    roles: [],
    projects: [],
    claims: [],
    skills: [],
    links: [],
    ...over,
  };
}

describe("role visibility and ordering", () => {
  const roles = [
    role("old", { start: "2007-08", end: "2022-08" }),
    role("pending", { start: "2011-10", end: "TODO" }),
    role("recent", { start: "2025-06", end: "2026-06" }),
    role("current-older", { start: "2025-07", end: undefined, current: true }),
    role("current-newer", { start: "2026-07", end: undefined, current: true, visibility: "resume" }),
    role("hidden", { start: "2024-01", end: "2024-06", visibility: "private" }),
  ];
  const career = fixture({ roles });

  it("resumeRoles: public and resume, current first, then newest start first", () => {
    expect(resumeRoles(career).map((r) => r.id)).toEqual([
      "current-newer",
      "current-older",
      "recent",
      "pending",
      "old",
    ]);
  });

  it("publicRoles: drops resume-only and private roles", () => {
    expect(publicRoles(career).map((r) => r.id)).toEqual(["current-older", "recent", "pending", "old"]);
  });

  it("compareRoles: equal start months sort by end, newest first, and a TODO end sorts newest", () => {
    const tied = [
      role("ended-early", { start: "2015-01", end: "2016-01" }),
      role("todo-end", { start: "2015-01", end: "TODO" }),
      role("ended-late", { start: "2015-01", end: "2019-05" }),
    ];
    expect([...tied].sort(compareRoles).map((r) => r.id)).toEqual(["todo-end", "ended-late", "ended-early"]);
  });

  it("does not mutate the input order", () => {
    resumeRoles(career);
    expect(career.roles.map((r) => r.id)[0]).toBe("old");
  });
});

describe("claimsFor", () => {
  const career = fixture({
    claims: [
      claim("pub", {
        metric: { value: "50+", basis: "Counted from records over the period." },
        evidence: [
          { kind: "attestation", ref: "att-01", visibility: "private" },
          {
            kind: "repo",
            ref: "https://github.com/example/repo",
            note: "Internal working note.",
            visibility: "public",
          },
          { kind: "artifact", ref: "secret.png", visibility: "private" },
        ],
      }),
      claim("res", { visibility: "resume" }),
      claim("priv", { visibility: "private" }),
    ],
  });

  it("public audience: only public claims, in the order asked", () => {
    expect(claimsFor(career, ["priv", "res", "pub", "missing"], "public").map((c) => c.id)).toEqual(["pub"]);
  });

  it("resume audience: public and resume claims, never private", () => {
    expect(claimsFor(career, ["res", "priv", "pub"], "resume").map((c) => c.id)).toEqual(["res", "pub"]);
  });

  it("strips attestations, private evidence and metric basis", () => {
    const [c] = claimsFor(career, ["pub"], "resume");
    expect(c?.metric).toEqual({ value: "50+" });
    expect(c?.evidence).toEqual([{ kind: "repo", ref: "https://github.com/example/repo" }]);
  });

  it("never carries evidence notes", () => {
    expect(JSON.stringify(claimsFor(career, ["pub", "res"], "resume"))).not.toContain("Internal working note");
  });
});

describe("projects", () => {
  const career = fixture({
    projects: [
      project("concept", { status: "concept" }),
      project("wip", { status: "in-progress" }),
      project("a", {}),
      project("private-shipped", { visibility: "private" }),
      project("b", { visibility: "resume" }),
      project("c", {}),
      project("d", {}),
    ],
  });

  it("resumeProjects: shipped first, never concept or private, capped", () => {
    const out = resumeProjects(career);
    expect(out.length).toBe(RESUME_PROJECTS_MAX);
    expect(out.map((p) => p.slug)).toEqual(["a", "b", "c"]);
  });

  it("resumeProjects: in-progress carries a label when it makes the cut", () => {
    const small = fixture({ projects: [project("a", {}), project("wip", { status: "in-progress" })] });
    const out = resumeProjects(small);
    expect(out.map((p) => p.slug)).toEqual(["a", "wip"]);
    expect(out[0]?.statusLabel).toBeUndefined();
    expect(out[1]?.statusLabel).toBe("in progress");
  });

  it("jsonResumeProjects: shipped and in-progress, uncapped, never concept or private", () => {
    const out = jsonResumeProjects(career);
    expect(out.map((p) => p.slug)).toEqual(["wip", "a", "b", "c", "d"]);
    expect(out[0]?.statusLabel).toBe("in progress");
  });

  it("shippedProjects: public audience drops resume-only and private", () => {
    expect(shippedProjects(career).map((p) => p.slug)).toEqual(["a", "c", "d"]);
    expect(shippedProjects(career, "resume").map((p) => p.slug)).toEqual(["a", "b", "c", "d"]);
  });
});

describe("resumeSkills", () => {
  it("caps groups and items", () => {
    const skills = Array.from({ length: 7 }, (_, g) => ({
      group: `g${g}`,
      items: Array.from({ length: 8 }, (_, i) => `s${g}-${i}`),
    }));
    const out = resumeSkills(fixture({ skills }));
    expect(out.length).toBe(SKILL_GROUPS_MAX);
    for (const g of out) expect(g.items.length).toBeLessThanOrEqual(SKILL_ITEMS_MAX);
    expect(allSkills(fixture({ skills })).length).toBe(7);
  });

  it("uses the same caps as claim rule R10", () => {
    expect(SKILL_GROUPS_MAX).toBe(RESUME_SKILL_GROUPS_MAX);
    expect(SKILL_ITEMS_MAX).toBe(RESUME_SKILL_ITEMS_MAX);
  });
});

describe("format", () => {
  it("formats months and ranges", () => {
    expect(formatMonth("2026-07")).toBe("Jul 2026");
    expect(formatMonth("2011-10")).toBe("Oct 2011");
    expect(formatRange("2026-07", undefined, true)).toBe("Jul 2026 to present");
    expect(formatRange("2025-06", "2026-06", false)).toBe("Jun 2025 to Jun 2026");
    expect(roleRange({ start: "2011-10", end: "TODO", current: false })).toBe("Oct 2011 to TODO");
  });
});

describe("real career.yaml", () => {
  const career = loadCareer();

  it("public output never includes resume-only or private items", () => {
    for (const r of publicRoles(career)) expect(r.visibility).toBe("public");
    for (const p of shippedProjects(career)) expect(p.visibility).toBe("public");
    const ids = career.claims.map((c) => c.id);
    for (const c of claimsFor(career, ids, "public")) {
      expect(career.claims.find((x) => x.id === c.id)?.visibility).toBe("public");
    }
  });

  it("no selector output contains an attestation ref", () => {
    const ids = career.claims.map((c) => c.id);
    const outputs = [
      publicRoles(career),
      resumeRoles(career),
      claimsFor(career, ids, "public"),
      claimsFor(career, ids, "resume"),
      resumeProjects(career),
      shippedProjects(career),
      shippedProjects(career, "resume"),
      resumeSkills(career),
      allSkills(career),
      jsonResumeProjects(career),
    ];
    for (const out of outputs) expect(JSON.stringify(out)).not.toMatch(ATTESTATION_REF);
  });

  it("resume projects never include private projects", () => {
    for (const p of resumeProjects(career)) expect(p.visibility).not.toBe("private");
  });
});
