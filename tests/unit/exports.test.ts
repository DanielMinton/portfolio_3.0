import { describe, expect, it } from "vitest";
import { loadCareer } from "../../scripts/lib/load-career.ts";
import {
  buildJsonResume,
  buildLinkedIn,
  buildLlmsTxt,
  byteLength,
  LINKEDIN_LIMITS,
  LLMS_TXT_MAX_BYTES,
  linkedInViolations,
  renderLinkedIn,
} from "../../src/lib/career/exports.ts";
import type { Career } from "../../src/lib/career/schema.ts";

const ATTESTATION_REF = /att-\d+/;

const career = loadCareer();

// Placeholder values ("TODO") are skipped: Neon Panda's end date prints "TODO" on purpose.
function privateTexts(c: Career): string[] {
  const all = [
    ...c.claims.filter((x) => x.visibility === "private").map((x) => x.text),
    ...c.roles.filter((x) => x.visibility === "private").flatMap((x) => [x.summary, x.title]),
    ...c.projects.filter((x) => x.visibility === "private").flatMap((x) => [x.name, x.outcome]),
  ];
  return all.filter((t) => t !== "TODO");
}

function resumeOnlyTexts(c: Career): string[] {
  return [
    ...c.claims.filter((x) => x.visibility === "resume").map((x) => x.text),
    ...c.roles.filter((x) => x.visibility === "resume").map((x) => x.summary),
    ...c.projects.filter((x) => x.visibility === "resume").map((x) => x.outcome),
  ];
}

// A copy of the real career with a private claim and role planted, so the privacy checks always have something to catch.
function withPlantedPrivate(): Career {
  const c = structuredClone(career);
  const secretClaim = "PLANTED private claim text that must never ship.";
  c.claims.push({
    id: "planted-private",
    text: secretClaim,
    evidence: [{ kind: "attestation", ref: "att-99", visibility: "private" }],
    visibility: "private",
  });
  const first = c.roles[0];
  if (first) first.claims = [...first.claims, "planted-private"];
  c.roles.push({
    id: "planted-role",
    org: "PLANTED org",
    title: "PLANTED title",
    location: "Nowhere",
    employment: "contract",
    start: "2030-01",
    current: true,
    summary: "PLANTED private role summary.",
    claims: ["planted-private"],
    visibility: "private",
  });
  return c;
}

const outputs = (c: Career): Record<string, string> => ({
  linkedin: renderLinkedIn(buildLinkedIn(c)),
  jsonResume: JSON.stringify(buildJsonResume(c)),
  llms: buildLlmsTxt(c),
});

describe("LinkedIn export", () => {
  it("real data is within every limit", () => {
    expect(linkedInViolations(buildLinkedIn(career))).toEqual([]);
  });

  it("About is person.summary", () => {
    expect(buildLinkedIn(career).about).toBe(career.person.summary);
  });

  it("flags headline, About and position descriptions over their limits", () => {
    const c = structuredClone(career);
    c.person.headline = "h".repeat(LINKEDIN_LIMITS.headline);
    c.person.summary = "a".repeat(LINKEDIN_LIMITS.about + 1);
    const data = buildLinkedIn(c);
    const first = data.positions[0];
    if (first) first.description = "d".repeat(LINKEDIN_LIMITS.position + 1);
    const fields = linkedInViolations(data).map((v) => v.field);
    expect(fields).toContain("headline");
    expect(fields).toContain("about");
    expect(fields.some((f) => f.startsWith("position "))).toBe(true);
  });

  it("allows values exactly at the limit", () => {
    const data = buildLinkedIn(career);
    data.about = "a".repeat(LINKEDIN_LIMITS.about);
    expect(linkedInViolations(data)).toEqual([]);
  });

  it("only lists public roles and public claims", () => {
    const data = buildLinkedIn(career);
    const publicIds = career.roles.filter((r) => r.visibility === "public");
    expect(data.positions).toHaveLength(publicIds.length);
    const text = renderLinkedIn(data);
    for (const t of resumeOnlyTexts(career)) expect(text).not.toContain(t);
  });
});

describe("JSON Resume", () => {
  const resume = buildJsonResume(career);

  it("has the v1.0.0 top-level sections", () => {
    for (const key of ["basics", "work", "projects", "skills"]) expect(resume).toHaveProperty(key);
  });

  it("includes resume roles and prints a TODO end date as-is", () => {
    const work = resume["work"] as Array<Record<string, unknown>>;
    expect(work).toHaveLength(career.roles.filter((r) => r.visibility !== "private").length);
    for (const role of career.roles.filter((r) => r.end === "TODO")) {
      expect(work.find((w) => w["position"] === role.title && w["name"] === role.org)?.["endDate"]).toBe("TODO");
    }
  });

  it("carries no evidence refs", () => {
    const json = JSON.stringify(resume);
    for (const claim of career.claims) {
      for (const e of claim.evidence) if (e.kind !== "url" && e.kind !== "repo") expect(json).not.toContain(e.ref);
    }
    expect(json).not.toContain("evidence");
  });
});

describe("llms.txt", () => {
  it(`is under ${LLMS_TXT_MAX_BYTES} bytes`, () => {
    expect(byteLength(buildLlmsTxt(career))).toBeLessThan(LLMS_TXT_MAX_BYTES);
  });

  it("has name, headline, subline and every link", () => {
    const text = buildLlmsTxt(career);
    expect(text).toContain(career.person.name);
    expect(text).toContain(career.person.headline);
    expect(text).toContain(career.person.subline);
    for (const l of career.links) expect(text).toContain(l.url);
  });

  it("leaves out resume-only items", () => {
    const text = buildLlmsTxt(career);
    for (const t of resumeOnlyTexts(career)) expect(text).not.toContain(t);
  });
});

describe("privacy across all exports", () => {
  for (const [label, c] of [
    ["real data", career],
    ["planted private items", withPlantedPrivate()],
  ] as const) {
    it(`${label}: no private text and no attestation ref`, () => {
      for (const [name, text] of Object.entries(outputs(c))) {
        expect(text, name).not.toMatch(ATTESTATION_REF);
        for (const t of privateTexts(c)) expect(text, `${name}: ${t}`).not.toContain(t);
        expect(text, name).not.toContain(String.fromCodePoint(0x2014));
      }
    });
  }
});
