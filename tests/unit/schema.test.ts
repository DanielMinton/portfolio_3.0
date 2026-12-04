import { describe, expect, it } from "vitest";
import { loadCareer } from "../../scripts/lib/load-career.ts";
import { Role } from "../../src/lib/career/schema.ts";

const baseRole = {
  id: "fixture-role",
  org: "Fixture Org",
  title: "Fixture Title",
  location: "Fixture City",
  employment: "contract",
  start: "2020-01",
  summary: "Fixture summary.",
  claims: [],
};

describe("career.yaml", () => {
  it("parses against the schema", () => {
    const career = loadCareer();
    expect(career.person.name.length).toBeGreaterThan(0);
    expect(career.roles.length).toBeGreaterThan(0);
  });

  it("applies defaults", () => {
    const career = loadCareer();
    for (const role of career.roles) {
      expect(typeof role.current).toBe("boolean");
      expect(["public", "resume", "private"]).toContain(role.visibility);
    }
  });
});

describe("Role end refinement", () => {
  it("accepts an ended role with an ISO month end", () => {
    expect(Role.safeParse({ ...baseRole, end: "2021-06" }).success).toBe(true);
  });

  it("accepts a current role without end", () => {
    expect(Role.safeParse({ ...baseRole, current: true }).success).toBe(true);
  });

  it("accepts the literal TODO as a pending end date", () => {
    const parsed = Role.safeParse({ ...baseRole, end: "TODO" });
    expect(parsed.success).toBe(true);
    expect(parsed.data?.end).toBe("TODO");
  });

  it("rejects a role that is neither current nor ended", () => {
    expect(Role.safeParse(baseRole).success).toBe(false);
  });

  it("rejects a current role that also has an end", () => {
    expect(Role.safeParse({ ...baseRole, current: true, end: "2021-06" }).success).toBe(false);
  });

  it("rejects a malformed end month", () => {
    expect(Role.safeParse({ ...baseRole, end: "2021-13" }).success).toBe(false);
    expect(Role.safeParse({ ...baseRole, end: "todo" }).success).toBe(false);
    expect(Role.safeParse({ ...baseRole, end: "June 2021" }).success).toBe(false);
  });

  it("rejects a malformed start month", () => {
    expect(Role.safeParse({ ...baseRole, start: "2020-1", end: "2021-06" }).success).toBe(false);
  });
});
