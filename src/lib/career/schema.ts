import { z } from "zod";

const isoMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/); // "2025-06"

export const Visibility = z.enum(["public", "resume", "private"]);
// public  = site + resume + exports
// resume  = resume PDF and JSON Resume only
// private = excluded from build output only. The repo is public, so "private" is NOT secret.
//           Anything confidential stays out of the repo entirely (see section 20).

export const Status = z.enum(["shipped", "in-progress", "concept"]);

export const Evidence = z.object({
  kind: z.enum(["repo", "url", "artifact", "attestation"]),
  // repo        public GitHub URL
  // url         public page (live product, press, listing)
  // artifact    file in content/evidence/<slug>/ (screenshot, diagram, redacted doc)
  // attestation someone who can confirm the claim. ref is an opaque id ("att-01");
  //             the name behind it lives outside the repo (Claude Project), never in git
  ref: z.string().min(1),
  note: z.string().max(200).optional(),
  visibility: Visibility.default("public"),
});

export const Claim = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  text: z.string().max(160),                 // the sentence as it appears in output
  metric: z.object({
    value: z.string(),                       // "50+", "9 years"
    basis: z.string().min(10),               // how it was counted
  }).optional(),
  evidence: z.array(Evidence).min(1),
  visibility: Visibility.default("public"),
});

export const Role = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  org: z.string(),
  title: z.string(),
  location: z.string(),
  employment: z.enum(["full-time", "contract", "founder", "part-time"]),
  start: isoMonth,
  end: z.union([isoMonth, z.literal("TODO")]).optional(), // omit only when current: true. "TODO" = date pending (R9)
  current: z.boolean().default(false),
  note: z.string().max(120).optional(),      // "Full-time 2011 to 2020; select client work since"
  summary: z.string().max(240),
  claims: z.array(z.string()),               // Claim ids
  visibility: Visibility.default("public"),
}).refine(r => r.current ? !r.end : !!r.end, { message: "end is required unless current" });

export const Project = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string(),
  oneLiner: z.string().max(80),
  status: Status,
  chapter: z.enum(["intake", "signal", "ledger", "evidence", "still-here"]).optional(),
  role: z.string().optional(),               // Role id this work belongs to
  stack: z.array(z.string()).max(8),
  outcome: z.string().max(200),
  claims: z.array(z.string()),
  caseStudy: z.boolean().default(false),     // true = content/projects/<slug>.mdx must exist
  visibility: Visibility.default("public"),
});

export const Career = z.object({
  person: z.object({
    name: z.string(),
    headline: z.string().max(60),            // D-01
    subline: z.string().max(90),
    location: z.string(),
    email: z.string().email(),
    summary: z.string().max(320),            // resume summary, 3 lines max at 10.5pt
  }),
  roles: z.array(Role),
  projects: z.array(Project),
  claims: z.array(Claim),
  skills: z.array(z.object({
    group: z.string(),                       // "Interface", "Services", "Data", "AI", "Infrastructure"
    items: z.array(z.string()).max(8),
  })),
  links: z.array(z.object({
    label: z.string(),
    url: z.string().url(),
  })),
});

export type Career = z.infer<typeof Career>;
