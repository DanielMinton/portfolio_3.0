// File helpers shared by the claim check and the privacy e2e test. No process.env reads except the denylist loader.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

/** All files under dir, recursively. Missing dir gives []. Files that vanish mid-walk are skipped. */
export function listFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of entries) {
    const full = join(dir, name);
    try {
      if (statSync(full).isDirectory()) out.push(...listFiles(full));
      else out.push(full);
    } catch {
      // removed by a concurrent build; skip
    }
  }
  return out;
}

/** CONTENT_DENYLIST from process.env, else from <root>/.env.local. Values are never printed. */
export function loadDenylistRaw(root: string): string | undefined {
  const fromEnv = process.env["CONTENT_DENYLIST"];
  if (fromEnv !== undefined && fromEnv.trim() !== "") return fromEnv;
  const file = resolve(root, ".env.local");
  if (!existsSync(file)) return undefined;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?CONTENT_DENYLIST\s*=\s*(.*)$/);
    if (!m) continue;
    let value = (m[1] ?? "").trim();
    const q = value[0];
    if ((q === '"' || q === "'") && value.endsWith(q) && value.length >= 2) value = value.slice(1, -1);
    else value = value.replace(/\s+#.*$/, "");
    return value;
  }
  return undefined;
}

/** The text layer of every page of a PDF, as an ATS would read it (items joined with spaces). */
export async function pdfText(data: Uint8Array): Promise<string> {
  const task = getDocument({ data });
  const doc = await task.promise;
  try {
    const parts: string[] = [];
    for (let n = 1; n <= doc.numPages; n += 1) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      parts.push(content.items.map((item) => ("str" in item ? item.str : "")).join(" "));
    }
    return parts.join("\n");
  } finally {
    await task.destroy();
  }
}
