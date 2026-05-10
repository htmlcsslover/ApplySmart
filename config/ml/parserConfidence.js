/**
 * Confidence scoring for resume entities (heuristic, no LLM).
 * Used by mlService after normalization — thresholds drive adaptive UI.
 */

import { isEntityRejected } from "../resume/parserCorrections.js";

export const CONF_HIGH = 0.8;
export const CONF_MED = 0.5;

function achievementLikeText(s) {
  const t = String(s || "").trim();
  if (!t) return false;
  if (/^(?:led|managed|mentored|developed|implemented|created|drove|spearheaded|reduced|increased|improved|delivered|built|designed|coordinated|oversaw|established)\b/i.test(t)) return true;
  if (t.length > 100 && /\b(and|or|which|that|by)\b/i.test(t)) return true;
  if (/\bmentored\b.*\bestablished\b/i.test(t) && t.length > 40) return true;
  return false;
}

function strongCertPattern(t) {
  return (
    /^(AWS|Google|Microsoft|Cisco|CompTIA|IBM|PMI|PMP|CAPM|ITIL|SHRM|CPA|CFA|CISA|CISSP|CCNA|Scrum\s+Alliance|Six\s+Sigma)/i.test(t.trim()) ||
    /\bAWS\s+Certified\b/i.test(t) ||
    /\bGoogle\s+[^.]{0,80}Certificate\b/i.test(t) ||
    /\bProject\s+Management\s+Professional\b/i.test(t) ||
    /\(PMP\)/i.test(t)
  );
}

/**
 * @param {{ name?: string, issuer?: string, date?: string }} cert
 * @param {{ sourceSection?: string }} [ctx]
 */
export function scoreCertificationEntity(cert, ctx = {}) {
  const name = String(cert?.name || "").trim();
  let score = 0.62;
  let inferred = true;
  const section = ctx.sourceSection || cert?._sourceSection || "";

  if (!name) return { score: 0, inferred: true, reason: "empty" };

  if (achievementLikeText(name)) {
    score = Math.min(score, 0.22);
    inferred = true;
    return { score, inferred, reason: "achievement-like" };
  }

  if (section === "certifications" || section === "education") {
    score = 0.78;
    inferred = false;
  }

  if (strongCertPattern(name)) {
    score = 0.94;
    inferred = section !== "certifications" && section !== "education";
  }

  if (/\b(certificate|certified|certification)\b/i.test(name) && name.length < 95) {
    score = Math.max(score, 0.72);
  }

  if (name.length > 130) score = Math.min(score, 0.45);

  if (isEntityRejected("certification", name)) score *= 0.35;

  return { score: Math.min(0.99, Math.round(score * 100) / 100), inferred, reason: "" };
}

/**
 * @param {{ name?: string, description?: string }} proj
 */
export function scoreProjectEntity(proj) {
  const name = String(proj?.name || "").trim();
  const desc = String(proj?.description || "").trim();
  const blob = `${name} ${desc}`.trim();
  let score = 0.55;
  let inferred = true;

  if (!name) return { score: 0, inferred: true, reason: "empty" };

  if (achievementLikeText(name) || achievementLikeText(desc)) {
    return { score: 0.12, inferred: true, reason: "achievement" };
  }

  if (/\b(certified|certificate|PMP|project management professional|google project management)\b/i.test(blob)) {
    return { score: 0.08, inferred: true, reason: "cert-not-project" };
  }

  const productHint =
    /\b(system|platform|application|app|tool|portal|dashboard|website|api|service|migration|map|framework)\b/i.test(
      name.toLowerCase(),
    );
  const titled = /^[A-Z][a-zA-Z0-9]+(?:\s+[A-Z][a-zA-Z0-9]+){1,6}$/.test(name);

  if (productHint && titled && name.length <= 88) {
    score = 0.9;
    inferred = false;
  } else if (productHint && name.length <= 100) {
    score = 0.72;
  } else {
    score = 0.38;
  }

  if (isEntityRejected("project", name)) score *= 0.35;

  return { score: Math.min(0.99, Math.round(score * 100) / 100), inferred, reason: "" };
}

export function scoreExperienceEntry(exp) {
  const title = String(exp?.title || exp?.jobTitle || "").trim();
  const company = String(exp?.company || "").trim();
  let score = 0.55;

  if (!title && !company) return { score: 0, reason: "empty" };
  if (achievementLikeText(title) && title.length > 55) return { score: 0.25, reason: "achievement-title" };
  if (/@|\bemail\b|\bphone\b|\blinkedin\b/i.test(title)) return { score: 0.28, reason: "contact-noise" };
  if (title && company && exp?.dates) score = 0.88;
  else if (title && company) score = 0.72;
  else if (title || company) score = 0.52;

  if (/^[a-z]{2,4}\s+[A-Z][a-z]+/.test(company) && company.length < 40) score -= 0.12;

  return { score: Math.min(0.99, Math.round(score * 100) / 100), reason: "" };
}

export function scoreExperienceAggregate(entries) {
  if (!entries?.length) return { avg: 0, weak: true };
  const scores = entries.map((e) => scoreExperienceEntry(e).score);
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  const weak = avg < 0.48 && entries.length < 2;
  return { avg: Math.round(avg * 100) / 100, weak };
}

export function scoreProfileDisplay(profile) {
  const summary = String(profile?.summary || "").trim();
  const name = String(profile?.name || "").trim();
  const headline = String(profile?.headline || "").trim();
  let score = 0.45;

  if (summary.length > 80 && /[.!?]/.test(summary)) score = 0.82;
  else if (summary.length > 50) score = 0.68;
  else if (summary.length > 20) score = 0.55;

  if (name && headline) score = Math.max(score, 0.72);
  if (name && !summary && !headline) score = Math.min(score, 0.42);

  return { score: Math.min(0.99, Math.round(score * 100) / 100) };
}

export function debugAdaptiveLog(label, payload) {
  if (typeof window === "undefined" || window.DEBUG_RESUME_PARSER !== true) return;
  console.groupCollapsed(`[ApplySmart adaptive] ${label}`);
  if (payload?.table) console.table(payload.table);
  else console.log(payload);
  if (payload?.suppressedEntities?.length) console.table(payload.suppressedEntities);
  console.groupEnd();
}
