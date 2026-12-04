# v2 copy archive

Verbatim text from https://portfolio-v2-lac-kappa.vercel.app/ as rendered on 2026-12-04. Kept for reuse in v3.
Nothing here goes into v3 output unless `career.yaml` backs it with evidence.

Flags found when archiving:

| Flag | Where | Problem |
|---|---|---|
| F1 | Operating Signals | "Current Role: Network Engineer, JPMorgan Chase" is out of date (contract ended June 2026) |
| F2 | Contact | LinkedIn link points to linkedin.com/in/danielminton. Correct profile: linkedin.com/in/themodernopossum |
| F3 | Projects 02, 03, Interface Gallery, Operating Signals | EvidenceLock and RouteGlass are presented as shipped ("Shipped Interfaces", "Now Building"). Status unconfirmed (README D-16) |
| F4 | Project 01 | Neon Panda stack listed as PostgreSQL, Node.js, TypeScript / React. v1 listed Rails. Confirm which is true for which years |
| F5 | Project 01 mock table | Client names (Atlas Co, Bridgepoint, Caelum LLC, Drift Studios, Echo Holdings) are illustrative. Label as sample data if reused |

---

## Meta

- Title: Daniel Minton - Full-Stack Engineer
- Description: Full-stack engineer. 10+ years shipping production software.

## Navigation

About · Work · Stack · Contact

## Hero

- Eyebrow: Forward-Deployed Systems Engineer
- H1: Daniel Minton
- Lede: I turn ambiguous operational problems into software people can inspect, trust, and use under pressure.
- Status line: Currently building source-grounded AI
- Buttons: View Work · Get In Touch

## 01 Built From Operations

I came into software through operations, not theory. Before chasing polished abstractions, I learned what happens when businesses rely on imperfect systems, unclear workflows, and people trying to make decisions under pressure.

That shaped how I build. I care about software that exposes what happened, where the data came from, who needs to review it, and what action is safe to take next.

My current work focuses on forward-deployed systems: source-grounded AI tools, network visibility platforms, trust-and-safety workflows, and operational software for messy real-world environments.

## Operating Capabilities: How I Work

A Forward-Deployed Systems Engineer works close to the real problem: the people, workflows, risks, broken handoffs, unclear requirements, legacy tools, and operational pressure. My job is to turn that chaos into software that gives people visibility, control, and proof.

Diagram nodes: Discovery · Systems · Delivery · Verify · Visibility · Trust

| Capability | Line | Tags |
|---|---|---|
| Discovery | Turning vague business pain into requirements, workflows, constraints, and first principles. | Workflows, Constraints, First Principles, Stakeholder Mapping, Requirements |
| Systems Design | Structuring the data, interfaces, APIs, permissions, and failure paths. | Data Modeling, API Design, Permissions, Failure Paths, Interfaces |
| Delivery | Shipping usable software, not just prototypes, with enough clarity that other people can operate it. | Production, Operability, Documentation, Handoff, Runbooks |
| AI Verification | Building AI workflows around citations, structured extraction, evals, and review queues. | Citations, Structured Outputs, Evals, Review Queues, RAG, Human Review |
| Infrastructure Visibility | Making hidden technical systems inspectable through dashboards, visualizations, and diagnostics. | Dashboards, Diagnostics, Network Probes, Visualization, Telemetry |
| Trust & Safety | Designing for access, moderation, human risk, documentation, and escalation. | Access Control, Moderation, Audit Logs, Escalation, Documentation |

## Selected Work: Projects That Matter

### 01 Neon Panda Client Operations System

- Tagline: Business operations software built under real client pressure.
- Body: Built and operated systems supporting client workflows, service delivery, reporting, billing coordination, support operations, and reconciliation discipline across years of real-world use. The work was less about novel architecture and more about the boring details that keep an operation honest: workflows people can follow, records they can verify, and surfaces they can review when something looks off.
- Stack shown: PostgreSQL · Node.js · TypeScript / React · +1 (F4)
- Proof points:
  - 50+ clients: Supported through operational workflows over years of use
  - Long-term reliability: Reconciliation discipline maintained across the lifetime of the platform
  - Operational ownership: Owned the system end to end: build, support, reporting, and change
- Mock UI: client status table (F5)

### 02 EvidenceLock (F3)

- Tagline: AI that cites before it claims.
- Body: A source-grounded document intelligence system that extracts structured information, flags inconsistencies, and generates reports where every important statement links back to evidence. Built for operational documents people actually rely on: service agreements, vendor records, client intake, incident reports, policies, meeting notes, invoices, and reports. The output is not a confident summary. It is a verifiable trail.
- Stack shown: Claude API · pgvector · PostgreSQL · +2
- Proof points:
  - Citation-anchored: Every important statement links to the document span it came from
  - Structured outputs: Extractions land in typed schemas, not free text
  - Human in the loop: Low-confidence outputs route to a review queue, not a confident summary
- Mock UI: "Extraction · doc-47.2" with two footnoted statements

### 03 RouteGlass (F3)

- Tagline: The internet, made visible.
- Body: A network intelligence tool that traces live routes, enriches each hop with ASN and latency data, and renders the full infrastructure path on an interactive 3D globe. Built around controlled probing, sane rate limits, and enrichment APIs so the tool can be operated without burning anyone or anything. The point is not a pretty visualization. The point is making infrastructure inspectable.
- Stack shown: Go · Three.js · TypeScript / React · +2
- Proof points:
  - Live trace + replay: Run a trace, watch it, save it, compare it later
  - Hop enrichment: Each hop carries ASN, network owner, geo, and latency context
  - Operator-safe probing: Rate limits, timeouts, and scoped targets by design
- Mock UI: globe with "SFO · AS13335" and "FRA · AS3320"

### 04 Ohana Recovery Trust Platform

- Tagline: Software for vulnerable human systems.
- Body: Peer-support infrastructure for meeting access, moderation, facilitator workflows, safety documentation, resource routing, and the tension between anonymity and accountability. The architecture is in progress. The question driving it is constant: how do you build for people who need privacy and protection at the same time, without quietly trading one for the other.
- Stack shown: Next.js · PostgreSQL · RBAC + Audit Logs · +2
- Proof points:
  - Access by design: Membership, facilitator, and admin scopes encoded from the schema up
  - Human risk first: Moderation and escalation treated as primary product surfaces
  - In-progress architecture: Trust-and-safety work, not a finished social network
- Mock UI: review queue (rep-115 to rep-118), audit log line

## Operating Signals

| Label | Value | Sub |
|---|---|---|
| Current Role (F1) | Network Engineer | JPMorgan Chase, San Francisco |
| Tenure | 9 yrs | Operating Neon Panda, 50+ B2B clients |
| Now Building (F3) | EvidenceLock | Source-grounded AI, network visibility, trust-and-safety |
| Open To | Forward-Deployed | Systems engineering, Bay Area or remote |

## Approach

- H2: I build control surfaces, not just applications.
- The strongest software does not merely collect inputs and display outputs. It helps people understand what happened, verify what is true, decide what needs action, and recover when something fails.
- I can work across the stack, but the stack is not the identity. The identity is judgment: knowing what should be automated, what should be reviewed, what should be logged, what should be blocked, and what must remain visible to a human.

Mode tabs: Operator · Engineer · Builder (only Operator text captured)

### Operator mode: Forward-deployed work, owned end to end.

Neon Panda was a real operation with real clients, real workflows, and real consequences when something broke. The work covered service delivery, reporting, billing coordination, support, and reconciliation discipline across years of continuous use. Forward-deployed means living next to the problem until the software actually answers it.

- Translated client pain into workflows people could actually follow.
- Owned support, reporting, and reconciliation as part of the same system.
- Built admin tools first, marketing pages second.

Proof points: 50+ clients (Supported through operational workflows and service delivery) · 9 years (Running real business systems under client pressure) · End to end (Build, support, reporting, and change owned by the same hands)

Search terms: Forward-deployed · Client systems · Operations · Reconciliation

## Stack Philosophy: The Tool Follows The Failure Mode

The tool follows the failure mode. For AI document systems, I use retrieval, citations, structured outputs, evals, and human review. For infrastructure tools, I use controlled probes, rate limits, enrichment APIs, caching, and visualization. For trust-and-safety systems, I use access control, audit logs, moderation workflows, and deliberate friction. For business operations, I use admin tools, reporting, workflow automation, and practical data models. The stack matters. The judgment about which tool answers which failure matters more.

| Group | Items |
|---|---|
| Interface | TypeScript, React, Next.js, Tailwind, Framer Motion, Three.js |
| Services | FastAPI, Go, Node.js, REST, WebSockets |
| Data | PostgreSQL, SQLite, pgvector, Redis, DuckDB |
| AI | OpenAI API, Claude API, Embeddings, RAG, Structured Outputs, Evals |
| Infrastructure | Linux, Docker, Vercel, GitHub Actions, Network Tools, Cloud APIs |
| Operations | Audit Logs, Review Queues, RBAC, Rate Limits, Incident Notes, Human Approval |

## Shipped Interfaces: Interface Gallery (F3)

- Neon Panda Operations Console: Internal admin for client workflows, reporting, and reconciliation review.
- EvidenceLock Report View: Citation-anchored extraction with per-statement evidence and review queue routing.
- RouteGlass Trace Layer: Live route inspection with hop enrichment, latency context, and run history.

## Get In Touch

- Email: daniel_minton@icloud.com
- Phone: Available on request
- Location: San Francisco, CA
- Calendly: https://calendly.com/danielminton
- GitHub: https://github.com/danielminton
- LinkedIn: https://linkedin.com/in/danielminton (F2)
