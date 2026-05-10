# ApplySmart Engineering Rules

## Architecture

ApplySmart uses a canonical resume intelligence pipeline.

ALL UI rendering must derive from the canonical model.

Never create duplicate parsing pipelines.

Never create parallel UI-only data structures.

Canonical object is the single source of truth.

Flow:

Resume Upload
→ AI/Local Parsing
→ Canonical Model
→ Local Storage
→ ML/UI Rendering
→ Dashboard/Profile Persistence

---

## Canonical Rules

- Never render directly from raw parser output
- Never render directly from Groq output
- Always normalize first
- Always save canonical locally
- Always read from canonical before rendering

Primary files:

- canonicalModel.js
- localCareerIntelligence.js
- mlUi.js
- render.js
- resumeStorage.js

---

## UI Rules

Dark mode first.

No horizontal overflow.

All cards responsive.

Avoid empty containers.

Hide sections with no meaningful data.

Pagination required for long datasets.

Never show placeholder garbage.

Never render confidence-failed entities.

---

## Resume Intelligence Rules

AI generates:

- profile
- experience
- projects
- certifications
- strengths
- gaps
- upskill recommendations
- suggested roles
- suggested jobs
- roadmap
- feedback
- target role analysis

ML/UI only displays validated canonical data.

If a field does not exist:
- hide container
- do not hallucinate UI

Examples:
- no certification expiration → hide expiration
- no projects → hide projects section
- sparse skills → show sparse-skill warning

---

## Parser Rules

Prefer precision over hallucination.

Never treat:
- achievement bullets
- summaries
- certifications
- metrics
- prose

as:
- project titles
- company names
- experience titles

Experience parsing requires:
- role
- company
- or recognizable work-history structure

Confidence-gate weak entities.

---

## Skill Intelligence Rules

Skills must be categorized into:

- technical
- soft
- business/operations
- customer support
- project management
- design/ux

Never duplicate semantic equivalents.

Examples:
- analytics = data analysis
- ui design = ux/ui

Skills may be inferred from:
- roles
- bullets
- certifications
- technologies
- responsibilities

but must be marked inferred when confidence is lower.

---

## Storage Rules

Everything persists locally.

Keys:

- APPLYSMART_CANONICAL_{userId}
- applications_{userId}

Never break backward compatibility.

---

## Development Rules

Before modifying:
1. Inspect existing architecture
2. Reuse helpers
3. Avoid duplicate logic
4. Maintain canonical pipeline

After modifying:
- test mobile
- test refresh persistence
- test empty-state rendering
- test pagination
- test localStorage hydration

Never introduce UI regressions.

---

## AI Agent Expectations

When implementing features:
- inspect all related files first
- trace full data flow
- verify render path
- verify storage path
- verify event lifecycle
- verify responsive layout

Do not partially patch symptoms.

Fix root architecture issues.