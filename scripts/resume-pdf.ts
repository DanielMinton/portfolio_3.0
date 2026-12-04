// Prints /resume to dist/daniel-minton-resume.pdf (README 15.3, steps 1 to 6). Run after astro build.
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { PDFDocument } from "pdf-lib";
import type { Browser } from "playwright";
import { chromium } from "playwright";
import { person, resumeSkills } from "../src/lib/career/select.ts";
import { loadCareer } from "./lib/load-career.ts";
import type { DistServer } from "./lib/serve-dist.ts";
import { serveDist } from "./lib/serve-dist.ts";

const OUT = resolve(process.cwd(), "dist/daniel-minton-resume.pdf");
// Letter is 11in tall; @page margins take 0.5in top and bottom. 96 CSS px per inch.
const CONTENT_HEIGHT_PX = (11 - 1) * 96;
const CONTENT_WIDTH_PX = (8.5 - 1.1) * 96;

async function main(): Promise<void> {
  const career = loadCareer();
  const me = person(career);
  const keywords = [me.headline, ...resumeSkills(career).flatMap((g) => g.items)];

  let server: DistServer | undefined;
  let browser: Browser | undefined;
  try {
    // 1. Serve dist/.
    server = await serveDist("dist");

    // 2. Load the page and wait for fonts.
    browser = await chromium.launch();
    const context = await browser.newContext({ baseURL: server.url });
    const page = await context.newPage();
    const response = await page.goto("/resume", { waitUntil: "networkidle" });
    if (response?.status() !== 200) {
      throw new Error(`/resume returned ${response?.status() ?? "no response"}. Run astro build first.`);
    }
    await page.evaluate(() => document.fonts.ready);

    // 3. Print media.
    await page.emulateMedia({ media: "print" });

    const fonts = await page.evaluate(() => {
      const faces: { family: string; status: string }[] = [];
      for (const f of document.fonts) faces.push({ family: f.family, status: f.status });
      const body = document.querySelector(".resume");
      return {
        geistLoaded: faces.some((f) => f.family.replaceAll('"', "") === "Geist Variable" && f.status === "loaded"),
        bodySize: body ? getComputedStyle(body).fontSize : "missing",
      };
    });
    if (!fonts.geistLoaded) throw new Error("Geist Variable did not load; the PDF would fall back to a system font.");

    // Measure the printable content height at the printable width, for the overflow message.
    await page.setViewportSize({ width: Math.floor(CONTENT_WIDTH_PX), height: CONTENT_HEIGHT_PX });
    const contentHeight = await page.evaluate(
      () => document.querySelector(".resume")?.getBoundingClientRect().height ?? 0,
    );

    // 4. Print.
    const pdf = await page.pdf({
      format: "Letter",
      printBackground: true,
      preferCSSPageSize: true,
      tagged: true,
      outline: false,
    });

    // 5. Check page count and set metadata.
    const doc = await PDFDocument.load(pdf, { updateMetadata: false });
    const pages = doc.getPageCount();
    const pct = ((contentHeight / CONTENT_HEIGHT_PX) * 100).toFixed(1);
    if (pages !== 1) {
      const over = contentHeight - CONTENT_HEIGHT_PX;
      throw new Error(
        `Resume prints to ${pages} pages; it must be exactly 1. ` +
          `Content is ${contentHeight.toFixed(0)}px tall against ${CONTENT_HEIGHT_PX}px (10in) available ` +
          `(${pct}%, about ${(over / 96).toFixed(2)}in over). Cut content in career.yaml or tighten print.css.`,
      );
    }
    doc.setTitle("Daniel Minton, Resume");
    doc.setAuthor("Daniel Minton");
    doc.setSubject(me.headline);
    doc.setKeywords(keywords);
    doc.setProducer("danielminton.com build");

    // 6. Write.
    await writeFile(OUT, await doc.save());
    console.log(
      `resume-pdf: wrote ${OUT} (1 page, body ${fonts.bodySize}, content ${contentHeight.toFixed(0)}px of ${CONTENT_HEIGHT_PX}px, ${pct}%)`,
    );
  } finally {
    // Close both even if one rejects; a live server socket would keep the process (and pnpm build) running.
    await Promise.allSettled([browser?.close(), server?.close()]);
  }
}

main().catch((error: unknown) => {
  console.error(`resume-pdf: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
