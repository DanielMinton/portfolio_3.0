// Claim check (README section 8).
// Usage: node scripts/check-claims.ts [--offline]   content/ and career.yaml rules; runs before astro build and in CI.
//        node scripts/check-claims.ts --dist        R5 and R8 on the fresh build output (dist/, PDF text, out/); runs last in build.
// Exit 1 on any error. Warnings print but do not fail. Rule logic lives in scripts/lib/claim-rules.ts.
import { existsSync, readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { parse } from "yaml";
import { Career } from "../src/lib/career/schema.ts";
import {
  type CareerInput,
  type CheckEnv,
  type Finding,
  parseDenylist,
  r2Reachable,
  r5Denylist,
  r8Voice,
  runSyncRules,
  type TextFile,
} from "./lib/claim-rules.ts";
import { CAREER_PATH } from "./lib/load-career.ts";
import { listFiles, loadDenylistRaw, pdfText } from "./lib/scan.ts";

const root = process.cwd();
const offline = process.argv.includes("--offline");
const distMode = process.argv.includes("--dist");
const env: CheckEnv = { ci: process.env["CI"], branch: process.env["GITHUB_REF_NAME"] };

function readText(paths: readonly string[]): TextFile[] {
  const out: TextFile[] = [];
  for (const p of paths) {
    try {
      out.push({ path: relative(root, p), content: readFileSync(p, "utf8") });
    } catch {
      // removed by a concurrent build; skip
    }
  }
  return out;
}

function print(f: Finding): void {
  console.log(`[${f.level}] ${f.rule} ${f.where}: ${f.message}`);
}

async function main(): Promise<number> {
  const raw = parse(readFileSync(resolve(root, CAREER_PATH), "utf8"));
  const parsed = Career.safeParse(raw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      console.log(`[error] schema ${issue.path.join(".")}: ${issue.message}`);
    }
    console.log("check-claims: career.yaml does not match the schema (README 7.2)");
    return 1;
  }
  const career = parsed.data as CareerInput;

  const contentFiles = listFiles(resolve(root, "content"));
  const mdxSlugs = listFiles(resolve(root, "content/projects"))
    .filter((p) => p.endsWith(".mdx"))
    .map((p) => relative(resolve(root, "content/projects"), p).replace(/\.mdx$/, ""));

  const denylist = parseDenylist(loadDenylistRaw(root));
  const findings: Finding[] = runSyncRules({
    career,
    mdxSlugs,
    denylistFiles: readText(contentFiles),
    voiceFiles: readText(contentFiles),
    denylist,
    env,
  });

  const notes: string[] = [];
  if (denylist.length === 0) {
    findings.push({
      rule: "R5",
      level: "warning",
      where: "CONTENT_DENYLIST",
      message: "denylist is empty, so R5 is untested",
    });
  }
  if (offline) notes.push("R2 skipped (--offline)");
  else findings.push(...(await r2Reachable(career, (url, init) => fetch(url, init), env)));

  const order = (f: Finding) => Number(f.rule.slice(1));
  findings.sort((a, b) => (a.level === b.level ? order(a) - order(b) : a.level === "error" ? -1 : 1));
  for (const f of findings) print(f);
  for (const n of notes) console.log(`[info] ${n}`);

  const errors = findings.filter((f) => f.level === "error").length;
  const warnings = findings.length - errors;
  console.log(
    `check-claims: ${errors} error(s), ${warnings} warning(s); scanned ${contentFiles.length} content file(s), ${denylist.length} denylist term(s)`,
  );
  return errors > 0 ? 1 : 0;
}

const PDF = "dist/daniel-minton-resume.pdf";

/** R5 and R8 over the output of the build that just ran. A missing dist/ or PDF is an error, not a pass. */
async function mainDist(): Promise<number> {
  const distFiles = listFiles(resolve(root, "dist"));
  const outFiles = listFiles(resolve(root, "out"));
  const findings: Finding[] = [];
  if (distFiles.length === 0) {
    console.log("[error] dist dist/: missing or empty. Run astro build first.");
    return 1;
  }
  const pdfPath = resolve(root, PDF);
  if (!existsSync(pdfPath)) {
    console.log(`[error] dist ${PDF}: missing. Run node scripts/resume-pdf.ts first.`);
    return 1;
  }
  const textFiles = readText([...distFiles, ...outFiles].filter((p) => !p.endsWith(".pdf")));
  // The PDF stores text in compressed streams, so scan its extracted text layer instead of its bytes.
  const pdf: TextFile = { path: `${PDF} (text layer)`, content: await pdfText(new Uint8Array(readFileSync(pdfPath))) };
  const denylist = parseDenylist(loadDenylistRaw(root));
  findings.push(...r5Denylist([...textFiles, pdf], denylist));
  findings.push(...r8Voice([...textFiles.filter((f) => /\.(html|txt|json|md|xml)$/.test(f.path)), pdf]));
  if (denylist.length === 0) {
    findings.push({
      rule: "R5",
      level: "warning",
      where: "CONTENT_DENYLIST",
      message: "denylist is empty, so R5 is untested",
    });
  }
  for (const f of findings) print(f);
  const errors = findings.filter((f) => f.level === "error").length;
  console.log(
    `check-claims --dist: ${errors} error(s), ${findings.length - errors} warning(s); scanned ${distFiles.length} dist file(s) incl. PDF text, ${outFiles.length} out file(s), ${denylist.length} denylist term(s)`,
  );
  return errors > 0 ? 1 : 0;
}

process.exitCode = distMode ? await mainDist() : await main();
