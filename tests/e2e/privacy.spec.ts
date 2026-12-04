// Privacy (README 20 and 21): nothing private, internal or denylisted reaches the build output or the exports.
// Reads the files on disk after `pnpm build` (and `pnpm export:linkedin` when out/ exists); the PDF is read
// through its text layer. Failures name the file and the item id only, never the matched text.
import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { parseDenylist } from "../../scripts/lib/claim-rules.ts";
import { loadCareer } from "../../scripts/lib/load-career.ts";
import { listFiles, loadDenylistRaw, pdfText } from "../../scripts/lib/scan.ts";

const root = process.cwd();
const PDF = "dist/daniel-minton-resume.pdf";
const TEXT_EXT = /\.(html|txt|json|xml|md|js|css|svg)$/;

/** Lowercase, no whitespace, so escaping and line breaks in the output cannot hide a match. */
const squash = (s: string) => s.toLowerCase().replace(/\s+/g, "");

function decodeEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(Number.parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/** Every string value in a JSON document, so JSON escapes cannot hide a match. */
function jsonStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) for (const v of value) jsonStrings(v, out);
  else if (value && typeof value === "object") for (const v of Object.values(value)) jsonStrings(v, out);
  return out;
}

type Output = { path: string; text: string };

async function loadOutputs(): Promise<Output[]> {
  const files = [...listFiles(resolve(root, "dist")), ...listFiles(resolve(root, "out"))];
  const out: Output[] = [];
  for (const file of files) {
    const path = relative(root, file);
    if (file.endsWith(".pdf")) {
      out.push({ path: `${path} (text layer)`, text: await pdfText(new Uint8Array(readFileSync(file))) });
      continue;
    }
    if (!TEXT_EXT.test(file)) continue;
    const raw = readFileSync(file, "utf8");
    if (file.endsWith(".json")) out.push({ path, text: `${raw}\n${jsonStrings(JSON.parse(raw)).join("\n")}` });
    else out.push({ path, text: `${raw}\n${decodeEntities(raw)}` });
  }
  return out;
}

type Needle = { id: string; text: string };

/** Strings that must never appear in output. Short or placeholder strings are skipped: public items can share them. */
function forbiddenNeedles(): Needle[] {
  const career = loadCareer();
  const needles: Needle[] = [];
  const add = (id: string, text: string | undefined) => {
    if (text === undefined) return;
    const t = text.trim();
    if (t.length >= 6 && !/^TODO\b/.test(t)) needles.push({ id, text: t });
  };
  for (const c of career.claims) {
    if (c.visibility === "private") add(`claims.${c.id}.text`, c.text);
    add(`claims.${c.id}.metric.basis`, c.metric?.basis);
    c.evidence.forEach((e, i) => {
      add(`claims.${c.id}.evidence[${i}].note`, e.note);
      if (e.visibility === "private" && e.kind !== "attestation") add(`claims.${c.id}.evidence[${i}].ref`, e.ref);
    });
  }
  for (const r of career.roles) {
    if (r.visibility !== "private") continue;
    add(`roles.${r.id}.title-org`, `${r.title}, ${r.org}`);
    add(`roles.${r.id}.summary`, r.summary);
  }
  for (const p of career.projects) {
    if (p.visibility !== "private") continue;
    add(`projects.${p.slug}.name`, p.name);
    add(`projects.${p.slug}.oneLiner`, p.oneLiner);
    add(`projects.${p.slug}.outcome`, p.outcome);
  }
  parseDenylist(loadDenylistRaw(root)).forEach((term, i) => {
    needles.push({ id: `CONTENT_DENYLIST term #${i + 1}`, text: term });
  });
  return needles;
}

test.describe("privacy", () => {
  test("build output and exports carry no private, internal or denylisted text", async () => {
    const outputs = await loadOutputs();
    expect(outputs.some((o) => o.path === "dist/resume/index.html")).toBe(true);
    expect(outputs.some((o) => o.path.startsWith(PDF))).toBe(true);

    const needles = forbiddenNeedles();
    const hits: { file: string; id: string }[] = [];
    for (const o of outputs) {
      const hay = squash(o.text);
      for (const n of needles) if (hay.includes(squash(n.text))) hits.push({ file: o.path, id: n.id });
      if (/att-\d+/i.test(o.text)) hits.push({ file: o.path, id: "attestation ref (att-NN)" });
    }
    expect(hits).toEqual([]);
  });

  test("positive control: the matcher finds a public claim in /resume and in the PDF text", async () => {
    const career = loadCareer();
    const pub = career.claims.find((c) => c.visibility === "public");
    expect(pub).toBeDefined();
    const target = squash(pub?.text ?? "");
    const outputs = await loadOutputs();
    const html = outputs.find((o) => o.path === "dist/resume/index.html");
    const pdf = outputs.find((o) => o.path.startsWith(PDF));
    expect(squash(html?.text ?? "").includes(target)).toBe(true);
    expect(squash(pdf?.text ?? "").includes(target)).toBe(true);
  });
});
