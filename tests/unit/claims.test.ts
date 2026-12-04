// Claim rules R1 to R10 (README section 8): one passing and one failing fixture per rule.
// Fixtures are invented and in memory. The em dash is written as an escape, never literally.
import { describe, expect, it } from "vitest";
import {
  type CareerInput,
  type FetchLike,
  parseDenylist,
  r1Evidence,
  r2Reachable,
  r3ShippedEvidence,
  r4MetricBasis,
  r5Denylist,
  r6RoleDates,
  r7References,
  r8Voice,
  r9Todos,
  r10ResumeSkills,
} from "../../scripts/lib/claim-rules.ts";

function fixture(): CareerInput {
  return {
    person: { name: "Test Person", headline: "Engineer", summary: "Builds things." },
    roles: [
      {
        id: "role-a",
        start: "2020-01",
        end: "2022-06",
        current: false,
        employment: "full-time",
        claims: ["claim-a"],
        visibility: "public",
      },
      { id: "role-b", start: "2022-07", current: true, employment: "full-time", claims: [], visibility: "public" },
    ],
    projects: [
      { slug: "proj-a", status: "shipped", claims: ["claim-a"], caseStudy: false, visibility: "public" },
      { slug: "proj-b", status: "in-progress", oneLiner: "TODO", claims: [], visibility: "private" },
    ],
    claims: [
      {
        id: "claim-a",
        text: "Built a thing.",
        metric: { value: "10", basis: "Counted from deploy logs." },
        evidence: [{ kind: "repo", ref: "https://example.test/repo", visibility: "public" }],
        visibility: "public",
      },
    ],
    skills: [{ group: "Core", items: ["TypeScript"] }],
    links: [{ label: "Site", url: "https://example.test" }],
  };
}

const branch = { ci: undefined, branch: undefined };
const ciMain = { ci: "true", branch: "main" };

describe("R1 evidence", () => {
  it("passes when every claim has evidence", () => {
    expect(r1Evidence(fixture())).toEqual([]);
  });
  it("fails on a claim with no evidence", () => {
    const c = fixture();
    c.claims = [{ id: "bare", text: "x", evidence: [] }];
    expect(r1Evidence(c).map((f) => [f.rule, f.level])).toEqual([["R1", "error"]]);
  });
});

describe("R2 reachability (injected fetch)", () => {
  it("passes on 200, falling back from HEAD 405 to GET", async () => {
    const calls: string[] = [];
    const fetchFn: FetchLike = async (_url, init) => {
      calls.push(init.method);
      expect(init.redirect).toBe("follow");
      return { status: init.method === "HEAD" ? 405 : 200 };
    };
    expect(await r2Reachable(fixture(), fetchFn, ciMain)).toEqual([]);
    expect(calls).toEqual(["HEAD", "GET"]);
  });
  it("fails on 404: error in CI, warning locally; attestation refs are never fetched", async () => {
    const c = fixture();
    c.claims?.[0]?.evidence?.push({ kind: "attestation", ref: "att-99", visibility: "private" });
    const seen: string[] = [];
    const fetchFn: FetchLike = async (url) => {
      seen.push(url);
      return { status: 404 };
    };
    const inCi = await r2Reachable(c, fetchFn, { ci: "true", branch: "feature" });
    expect(inCi.map((f) => [f.rule, f.level])).toEqual([["R2", "error"]]);
    const local = await r2Reachable(c, fetchFn, branch);
    expect(local.map((f) => f.level)).toEqual(["warning"]);
    expect(seen.every((u) => u.startsWith("https://"))).toBe(true);
  });
  it("fails when fetch throws", async () => {
    const fetchFn: FetchLike = async () => {
      throw new Error("offline");
    };
    expect((await r2Reachable(fixture(), fetchFn, ciMain)).map((f) => f.rule)).toEqual(["R2"]);
  });
});

describe("R3 shipped evidence", () => {
  it("passes when a shipped project has public repo evidence", () => {
    expect(r3ShippedEvidence(fixture())).toEqual([]);
  });
  it("fails when the only evidence is a private attestation", () => {
    const c = fixture();
    c.claims = [
      { id: "claim-a", text: "x", evidence: [{ kind: "attestation", ref: "att-99", visibility: "private" }] },
    ];
    expect(r3ShippedEvidence(c).map((f) => [f.rule, f.where])).toEqual([["R3", "projects.proj-a"]]);
  });
});

describe("R4 metric basis", () => {
  it("passes with a real basis", () => {
    expect(r4MetricBasis(fixture())).toEqual([]);
  });
  it("fails on a TODO basis and a short basis, without echoing the basis", () => {
    const c = fixture();
    c.claims = [
      { id: "m1", metric: { value: "5", basis: "TODO count the invoices" }, evidence: [] },
      { id: "m2", metric: { value: "5", basis: "short" }, evidence: [] },
    ];
    const f = r4MetricBasis(c);
    expect(f.map((x) => x.where)).toEqual(["claims.m1.metric.basis", "claims.m2.metric.basis"]);
    expect(JSON.stringify(f)).not.toContain("invoices");
  });
});

describe("R5 denylist (injected terms)", () => {
  const files = [{ path: "content/a.yaml", content: "Worked with Acme Widgets on things." }];
  it("passes when no term appears", () => {
    expect(r5Denylist(files, parseDenylist("Globex, Initech"))).toEqual([]);
  });
  it("fails case-insensitively and never prints the term", () => {
    const f = r5Denylist(files, parseDenylist(" , globex ,ACME WIDGETS,"));
    expect(f.map((x) => [x.rule, x.level, x.where])).toEqual([["R5", "error", "content/a.yaml"]]);
    expect(f[0]?.message).toBe("contains denylist term #2");
    expect(JSON.stringify(f).toLowerCase()).not.toContain("acme");
  });
});

describe("R6 role dates", () => {
  it("passes on valid dates, one current full-time role, and an end of TODO", () => {
    const c = fixture();
    c.roles?.push({ id: "role-c", start: "2010-01", end: "TODO", employment: "founder" });
    expect(r6RoleDates(c)).toEqual([]);
  });
  it("fails on bad format, end before start, and two current full-time roles", () => {
    const c = fixture();
    c.roles = [
      { id: "fmt", start: "2020-1", end: "2021-01", employment: "contract" },
      { id: "order", start: "2021-05", end: "2021-05", employment: "contract" },
      { id: "cur1", start: "2022-01", current: true, employment: "full-time" },
      { id: "cur2", start: "2023-01", current: true, employment: "full-time" },
    ];
    expect(r6RoleDates(c).map((f) => f.where)).toEqual(["roles.fmt.start", "roles.order.end", "roles"]);
  });
});

describe("R7 references", () => {
  it("passes when ids resolve and case studies match MDX files", () => {
    const c = fixture();
    const p = c.projects?.[0];
    if (p) p.caseStudy = true;
    expect(r7References(c, ["proj-a"])).toEqual([]);
  });
  it("fails on an unknown claim id, a missing MDX file and an orphaned MDX file", () => {
    const c = fixture();
    c.roles?.[0]?.claims?.push("ghost");
    const p = c.projects?.[0];
    if (p) p.caseStudy = true;
    expect(r7References(c, ["orphan"]).map((f) => f.where)).toEqual([
      "roles.role-a.claims",
      "projects.proj-a",
      "content/projects/orphan.mdx",
    ]);
  });
});

describe("R8 voice", () => {
  it("passes on plain copy", () => {
    expect(r8Voice([{ path: "dist/index.html", content: "<p>Built it, shipped it: done.</p>" }])).toEqual([]);
  });
  it("fails on an em dash and banned words", () => {
    const f = r8Voice([{ path: "content/a.yaml", content: "ok\nA \u2014 B\nWe Leverage seamless tools." }]);
    expect(f.map((x) => [x.rule, x.where, x.message])).toEqual([
      ["R8", "content/a.yaml:2", "contains an em dash (U+2014)"],
      ["R8", "content/a.yaml:3", 'banned word "leverage"'],
      ["R8", "content/a.yaml:3", 'banned word "seamless"'],
    ]);
  });
});

describe("R9 TODO", () => {
  it("passes when TODOs exist only in private items and private evidence", () => {
    const c = fixture();
    c.claims?.[0]?.evidence?.push({ kind: "attestation", ref: "att-99", note: "TODO", visibility: "private" });
    expect(r9Todos(c, ciMain)).toEqual([]);
  });
  it("fails on a TODO role end: error in CI on main, warning on branches", () => {
    const c = fixture();
    const r = c.roles?.[0];
    if (r) r.end = "TODO";
    expect(r9Todos(c, ciMain).map((f) => [f.rule, f.level, f.where])).toEqual([["R9", "error", "roles.role-a.end"]]);
    expect(r9Todos(c, { ci: "true", branch: "feature" }).map((f) => f.level)).toEqual(["warning"]);
    expect(r9Todos(c, branch).map((f) => f.level)).toEqual(["warning"]);
  });
});

describe("R10 resume skills caps", () => {
  const groups = (n: number, items = 3) =>
    Array.from({ length: n }, (_, i) => ({
      group: `G${i + 1}`,
      items: Array.from({ length: items }, (_, j) => `s${j}`),
    }));
  it("passes with 5 groups of 8 items", () => {
    const c = fixture();
    c.skills = groups(5, 8);
    expect(r10ResumeSkills(c, ciMain)).toEqual([]);
  });
  it("names the groups the resume leaves out: error in CI on main, warning on branches", () => {
    const c = fixture();
    c.skills = groups(6);
    const f = r10ResumeSkills(c, ciMain);
    expect(f.map((x) => [x.rule, x.level, x.where])).toEqual([["R10", "error", "skills"]]);
    expect(f[0]?.message).toContain("G6");
    expect(r10ResumeSkills(c, branch).map((x) => x.level)).toEqual(["warning"]);
  });
  it("flags a group over 8 items", () => {
    const c = fixture();
    c.skills = groups(2, 9);
    expect(r10ResumeSkills(c, branch).map((x) => x.where)).toEqual(["skills[0]", "skills[1]"]);
  });
});
