// Resume checks (README 15.3 step 7, README 21): the PDF is one page of real text, and /resume is clean.
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { loadCareer } from "../../scripts/lib/load-career.ts";
import { person, resumeRoles } from "../../src/lib/career/select.ts";

const PDF_PATH = resolve(process.cwd(), "dist/daniel-minton-resume.pdf");
const squash = (s: string) => s.replace(/\s+/g, "");

test.describe("resume", () => {
  test("PDF is exactly one page of real text with name, headline and every role title", async () => {
    const career = loadCareer();
    const me = person(career);
    const data = new Uint8Array(await readFile(PDF_PATH));
    const task = getDocument({ data });
    const doc = await task.promise;
    try {
      expect(doc.numPages).toBe(1);
      const page = await doc.getPage(1);
      const content = await page.getTextContent();
      const text = squash(content.items.map((item) => ("str" in item ? item.str : "")).join(""));
      expect(text).toContain(squash(me.name));
      expect(text).toContain(squash(me.headline));
      const roles = resumeRoles(career);
      expect(roles.length).toBeGreaterThan(0);
      for (const role of roles) {
        expect(text).toContain(squash(role.title));
        // A real separator between employer and location, so an ATS does not read them as one string.
        expect(text).toContain(squash(`${role.title}, ${role.org} \u00B7 ${role.location}`));
      }
    } finally {
      await task.destroy();
    }
  });

  test("PDF is served at /daniel-minton-resume.pdf", async ({ request }) => {
    const response = await request.get("/daniel-minton-resume.pdf");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("application/pdf");
  });

  test("/resume returns 200 with no console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(err.message));
    const response = await page.goto("/resume", { waitUntil: "networkidle" });
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(person(loadCareer()).name);
    await expect(page.getByRole("link", { name: "Download PDF" })).toHaveAttribute("href", "/daniel-minton-resume.pdf");
    expect(errors).toEqual([]);
  });

  test("/resume has zero axe violations", async ({ page }) => {
    await page.goto("/resume", { waitUntil: "networkidle" });
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
});
