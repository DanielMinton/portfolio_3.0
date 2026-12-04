// /llms.txt: plain text summary for language models (README section 16). Fails the build at 2 KB or more.
import type { APIRoute } from "astro";
import { loadCareer } from "../../scripts/lib/load-career.ts";
import { buildLlmsTxt, byteLength, LLMS_TXT_MAX_BYTES } from "../lib/career/exports.ts";

export const GET: APIRoute = () => {
  const body = buildLlmsTxt(loadCareer());
  const size = byteLength(body);
  if (size >= LLMS_TXT_MAX_BYTES)
    throw new Error(`llms.txt is ${size} bytes; the limit is under ${LLMS_TXT_MAX_BYTES}`);
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
