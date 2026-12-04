// /resume.json: JSON Resume v1.0.0 (README section 16). Public and resume items only, no evidence refs.
import type { APIRoute } from "astro";
import { loadCareer } from "../../scripts/lib/load-career.ts";
import { buildJsonResume } from "../lib/career/exports.ts";

export const GET: APIRoute = () =>
  new Response(`${JSON.stringify(buildJsonResume(loadCareer()), null, 2)}\n`, {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
