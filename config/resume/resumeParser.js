/**
 * ApplySmart resume parser — fifth pass: layered heuristics (no LLM).
 *
 * Pipeline:
 *   Stage 1 — Raw text cleanup (normalizeResumeText)
 *   Stage 2 — Section detection (headings → spans)
 *   Stage 3 — Entity extraction (contact, dates, companies, roles, certs, skills, projects)
 *   Stage 4 — Semantic classification (achievements vs roles vs summaries)
 *   Stage 5 — Normalization + dedupe (skills, highlights, experience blocks)
 *   Stage 6 — Shape for UI / buildLocalStructuredResume (return object)
 */

import {
  extractKeywordsFromText,
  extractSkillsFromText,
  extractSoftSkillsFromText,
} from "../ml/skillExtractor.js";
import { dedupeObjects, dedupeStrings, normalizeText } from "../ml/textProcessor.js";
import {
  dedupeSkillsBySemanticMeaning,
} from "./resumeSkillClassifier.js";

// ─── Debug ───────────────────────────────────────────────────────────────────

function parserDebugEnabled() {
  return typeof window !== "undefined" && window.DEBUG_RESUME_PARSER === true;
}

function logParserStage(stage, payload) {
  if (!parserDebugEnabled()) return;
  console.log(`[resumeParser] ${stage}`, payload);
}

// ─── Stage 1: cleanup ─────────────────────────────────────────────────────────

export function normalizeResumeText(text) {
  return String(text || "")
    .replace(/[\uFB01\uFB02]/g, (match) => (match === "\uFB01" ? "fi" : "fl"))
    .replace(/\r/g, "\n")
    .replace(/[\u2022\u25CF\u25AA\u25AB\u25E6]/g, "\n")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function stripInlineContact(line) {
  let s = String(line || "");
  s = s.replace(/[\w.+-]+@[\w.-]+\.\w+/gi, " ");
  s = s.replace(/(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g, " ");
  s = s.replace(/linkedin\.com\/[\w./-]+/gi, " ");
  s = s.replace(/https?:\/\/[^\s]+/gi, " ");
  s = s.replace(/\bwww\.[^\s]+/gi, " ");
  s = s.replace(/\s{2,}/g, " ").replace(/^[,|\s-]+|[,|\s-]+$/g, "").trim();
  return s;
}

// ─── Heuristic detectors (Stage 3–4) ──────────────────────────────────────────

/** True if the line is clearly contact / URL / phone (contact block). */
export function detectContactBlock(line) {
  const s = String(line || "").trim();
  if (!s) return false;
  if (/[\w.+-]+@[\w.-]+\.\w+/i.test(s)) return true;
  if (/(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/.test(s)) return true;
  if (/linkedin\.com|github\.com|portfolio|https?:|www\./i.test(s)) return true;
  if (/^\+?\d[\d\s().-]{8,}\d$/.test(s)) return true;
  return false;
}

/** Section title lines for summary / profile (not body). */
export function detectExecutiveSummary(line) {
  const h = normalizeHeading(line);
  return (
    h === "executive summary" ||
    h === "professional summary" ||
    h === "summary" ||
    h === "profile" ||
    h === "career summary" ||
    h === "overview" ||
    h.startsWith("executive summary ") ||
    h.startsWith("professional summary ")
  );
}

const ACTION_VERB =
  /^(?:[-*•\u2022\s]*)(?:re)?(?:led|managed|directed|developed|implemented|created|drove|spearheaded|reduced|increased|improved|achieved|delivered|built|designed|coordinated|oversaw|executed|launched|expanded|transformed|grew|saved|negotiated|streamlined|established|headed|supervised|trained|mentored|resolved|handled|supported|analyzed|optimized|consolidated|accelerated|secured|generated|cut|lowered|raised|boosted)/i;

/** Quantified or verb-led bullet → achievement. */
export function detectAchievementBullet(line) {
  const s = String(line || "").trim();
  if (!s || s === "0") return false;
  if (/^[-*•\u2022]\s*/.test(s) && s.length > 12) return true;
  if (ACTION_VERB.test(s)) return true;
  if (/\d+(?:\.\d+)?%|\$\d|million|billion|\b\d+k\b/i.test(s) && s.length > 20) return true;
  return false;
}

const ROLE_WORD =
  /\b(director|manager|lead|engineer|developer|analyst|consultant|specialist|coordinator|architect|designer|executive|officer|president|vp|vice president|head|chief|associate|intern|assistant|supervisor|strategist|partner|founder|owner|representative|agent|technician|operator|planner|administrator)\b/i;

/** Title-like role line (not contact, not achievement). */
export function detectRoleLine(line) {
  const s0 = String(line || "").trim();
  if (!s0 || s0 === "0") return false;
  if (detectContactBlock(s0)) return false;
  if (detectAchievementBullet(s0)) return false;
  if (detectExecutiveSummary(s0)) return false;
  if (isResumeSectionHeading(s0)) return false;
  const s = stripInlineContact(s0);
  if (!s || s.length < 3 || s.length > 100) return false;
  if (/^\d{4}\s*[-–—]/.test(s)) return false;
  if (/^\w+\s+\d{4}\s*[-–—]/i.test(s)) return false;
  if (ROLE_WORD.test(s) || /^[A-Z][^.!?]{2,60}$/.test(s)) return true;
  return false;
}

/** Company name candidate (second line of block or inline). */
export function detectCompanyLine(line) {
  const s = stripInlineContact(String(line || "").trim());
  if (!s || detectAchievementBullet(s) || detectRoleLine(s)) return false;
  if (/\b(inc\.?|llc|ltd\.?|corp\.?|corporation|company|ventures|group|holdings|partners|plc)\b/i.test(s)) return true;
  if (s.length >= 2 && s.length <= 80 && !/\d{4}\s*[-–—]\s*(?:present|\d{4})/i.test(s)) {
    if (/^[A-Z]/.test(s) && !ROLE_WORD.test(s) && s.split(/\s+/).length <= 8) return true;
  }
  return false;
}

/** Named build / product (not cert, not generic achievement). */
export function detectRealProjectName(line) {
  const s = stripInlineContact(String(line || "").trim());
  if (!s || s.length < 6 || s.length > 88) return false;
  if (detectCertificationName(s)) return false;
  if (detectAchievementStatement(s)) return false;
  if (/\b(project management professional|certificate|certified|pmp|capm|aws certified|google project management)\b/i.test(s)) {
    return false;
  }
  const lower = s.toLowerCase();
  const productHint =
    /\b(system|platform|application|app|tool|portal|dashboard|website|api|service|migration|map|framework|library|module|prototype)\b/i.test(
      lower,
    );
  const titled = /^[A-Z][a-zA-Z0-9]+(?:\s+[A-Z][a-zA-Z0-9]+){1,6}$/.test(s);
  if (!productHint || !titled) return false;
  if (/\b(led|managed|mentored|developed|implemented|increased|reduced)\b/i.test(lower)) return false;
  return true;
}

/** Issuing org heuristics (AWS, Google, PMI, Microsoft, …). */
export function detectCertificationIssuer(line) {
  const s = String(line || "").trim();
  const m = s.match(/\b(?:from|by|via)\s+([A-Za-z0-9 &.-]{2,55})/i);
  if (m) return m[1].trim();
  if (/\bAWS\b/i.test(s) && /\bcertified\b/i.test(s)) return "AWS";
  if (/\bGoogle\b/i.test(s)) return "Google";
  if (/\bMicrosoft\b/i.test(s)) return "Microsoft";
  if (/\bCisco\b/i.test(s)) return "Cisco";
  if (/\bIBM\b/i.test(s)) return "IBM";
  if (/\bCompTIA\b/i.test(s)) return "CompTIA";
  if (/\bPMI\b|PMP|Project Management Professional/i.test(s)) return "PMI";
  if (/\bScrum\s+Alliance\b/i.test(s)) return "Scrum Alliance";
  if (/\bSix\s+Sigma\b/i.test(s)) return "Six Sigma";
  return "";
}

export function detectCertificationExpiration(line) {
  const s = String(line || "").trim();
  const m = s.match(/\b(?:exp|expires?|expiration|valid until)\s*[:\s.-]*([A-Za-z0-9/.\-\s]{4,32})/i);
  return m ? m[1].trim() : "";
}

/** Associate | Professional | Expert | Foundation | Yellow Belt … */
export function detectCertificationLevel(line) {
  const s = String(line || "").trim();
  if (/\b(associate|foundational|foundation)\s+level\b/i.test(s)) return "Associate";
  if (/\bprofessional\s+level\b|\bprofessional\b/i.test(s) && /\bcertified\b/i.test(s)) return "Professional";
  if (/\bexpert\b|\badvanced\b/i.test(s) && /\bcert/i.test(s)) return "Advanced";
  if (/Yellow\s+Belt|Green\s+Belt|Black\s+Belt/i.test(s)) return "Six Sigma";
  return "";
}

function detectCertificationVendorCategory(line) {
  const s = String(line || "").toLowerCase();
  if (/aws|azure|gcp|cloud/.test(s)) return "Cloud";
  if (/google|meta\b/.test(s)) return "Google";
  if (/microsoft|azure/.test(s)) return "Microsoft";
  if (/cisco|ccna|ccnp/.test(s)) return "Networking";
  if (/pmp|capm|pmi|project management/.test(s)) return "PMI";
  if (/comptia|security\+|network\+/i.test(line)) return "CompTIA";
  return "";
}

/** Certifications & credentials — rejects achievement / responsibility prose. */
export function detectCertificationName(line) {
  const s = String(line || "").trim();
  if (!s || s.length > 155) return false;

  if (/\bmentored\b/i.test(s) && s.length > 35) return false;
  if (/\bestablished\b.*\b(processes|procedures)\b/i.test(s) && s.length > 40) return false;
  if (/\b(junior|senior)\s+engineers?\b/i.test(s) && /\band\b/i.test(s) && s.length > 50) return false;

  if (detectAchievementBullet(s)) {
    const certInAchievement =
      /\b(AWS\s+Certified|Google\s+[^.]{0,60}Certificate|PMP\b|CAPM|ITIL\s+Foundation|Microsoft\s+Certified)\b/i.test(s);
    if (!certInAchievement) return false;
  }

  if (s.length > 95 && !/\b(certified|certificate|certification|PMP|AWS\s+Certified|Google|Microsoft\s+Certified|ITIL|CPA|CFA)\b/i.test(s)) {
    return false;
  }

  if (/\b(certified|certificate|certification|credential|license)\b/i.test(s)) return true;
  if (/\bPMP\b|CAPM|ITIL|SHRM|CPA|CFA|CISA|CISSP|CCNA|AWS\s+Certified|Google\s+[^.]+Certificate/i.test(s)) return true;
  if (/Project Management Professional/i.test(s)) return true;
  return false;
}

/** Long verb-led outcome sentence — not a project title. */
export function detectAchievementStatement(line) {
  return detectAchievementBullet(line);
}

// ─── Stage 2: sections ───────────────────────────────────────────────────────

function getMeaningfulLines(text) {
  return String(text || "")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && line !== "0");
}

function normalizeHeading(line) {
  return String(line || "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const SECTION_KEYS = [
  "summary",
  "profile",
  "professional summary",
  "executive summary",
  "career summary",
  "overview",
  "skills",
  "technical skills",
  "core competencies",
  "competencies",
  "experience",
  "work experience",
  "professional experience",
  "employment",
  "employment history",
  "professional background",
  "relevant experience",
  "projects",
  "project highlights",
  "education",
  "certifications",
  "certification",
  "licenses",
  "awards",
  "achievements",
  "career highlights",
  "volunteer",
];

export function isResumeSectionHeading(line) {
  const heading = normalizeHeading(line);
  return SECTION_KEYS.includes(heading);
}

/**
 * @returns {Record<string, { start: number, end: number }>}
 */
function detectSectionSpans(lines) {
  /** @type {Record<string, { start: number, end: number }>} */
  const spans = {};
  const starts = [];

  lines.forEach((line, i) => {
    if (!isResumeSectionHeading(line) && !detectExecutiveSummary(line)) return;
    const key = headingToKey(line);
    if (key) starts.push({ key, index: i });
  });

  starts.sort((a, b) => a.index - b.index);
  for (let s = 0; s < starts.length; s++) {
    const { key, index } = starts[s];
    const end = s + 1 < starts.length ? starts[s + 1].index : lines.length;
    if (!spans[key] || spans[key].start > index) spans[key] = { start: index + 1, end };
  }

  logParserStage("Stage 2 sections", spans);
  return spans;
}

function headingToKey(line) {
  const h = normalizeHeading(line);
  if (["summary", "profile", "executive summary", "professional summary", "career summary", "overview"].includes(h)) {
    return "summary";
  }
  if (["skills", "technical skills", "core competencies", "competencies"].includes(h)) return "skills";
  if (
    [
      "experience",
      "work experience",
      "professional experience",
      "employment",
      "employment history",
      "professional background",
      "relevant experience",
    ].includes(h)
  ) {
    return "experience";
  }
  if (["projects", "project highlights"].includes(h)) return "projects";
  if (["education"].includes(h)) return "education";
  if (["certifications", "certification", "licenses"].includes(h)) return "certifications";
  if (["achievements", "career highlights"].includes(h)) return "highlights";
  if (["awards"].includes(h)) return "awards";
  if (["volunteer"].includes(h)) return "volunteer";
  return null;
}

function sliceSection(lines, span) {
  if (!span) return [];
  return lines.slice(span.start, span.end);
}

// ─── Stage 3: entity extraction ───────────────────────────────────────────────

function extractContactFromLines(lines) {
  const email = (lines.join("\n").match(/[\w.+-]+@[\w.-]+\.\w+/) || [])[0] || "";
  const phone = (lines.join("\n").match(/(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/) || [])[0] || "";
  const linkedin = (lines.join("\n").match(/linkedin\.com\/[\w./-]+/i) || [])[0] || "";
  return { email, phone, linkedin };
}

function stripSummaryHeadingPrefix(text) {
  return String(text || "")
    .replace(/^\s*(executive|professional)\s+summary\s*:?\s*/i, "")
    .replace(/^\s*summary\s*:?\s*/i, "")
    .replace(/^\s*profile\s*:?\s*/i, "")
    .trim();
}

function extractSummaryBody(lines, spans) {
  const fromSpan = spans.summary ? sliceSection(lines, spans.summary) : [];
  if (fromSpan.length) {
    return stripSummaryHeadingPrefix(fromSpan.join(" ").replace(/\s+/g, " ").trim());
  }
  const pre = [];
  for (const line of lines) {
    if (isResumeSectionHeading(line) || detectExecutiveSummary(line)) break;
    if (detectContactBlock(line)) continue;
    pre.push(line);
    if (pre.length >= 5) break;
  }
  if (pre.length && /^[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,3}$/.test(pre[0].trim()) && pre[0].length < 48) {
    pre.shift();
  }
  return stripSummaryHeadingPrefix(pre.join(" ").replace(/\s+/g, " ").trim());
}

const DATE_RANGE_RE =
  /\b(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)\.?\s*)?(?:20\d{2}|19\d{2})\s*[-–—]\s*(?:present|current|now|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)\.?\s*)?(?:20\d{2}|19\d{2})|\b(?:20\d{2}|19\d{2})\s*[-–—]\s*(?:present|current|now)\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)\.?\s*(?:20\d{2}|19\d{2})\s*[-–—]\s*(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)\.?\s*)?(?:20\d{2}|19\d{2}|present|current)/i;

function extractDatesFromLine(line) {
  const m = String(line || "").match(DATE_RANGE_RE);
  return m ? m[0].trim() : "";
}

const EMP_TYPE = /\b(full[-\s]?time|part[-\s]?time|contract|contractor|freelance|consulting|internship)\b/i;

function parseExperienceLineMeta(line) {
  const dates = extractDatesFromLine(line);
  let rest = String(line || "").replace(dates, "").replace(/\s{2,}/g, " ").trim();
  rest = stripInlineContact(rest);
  const employmentType = (rest.match(EMP_TYPE) || [])[0] || "";
  rest = rest.replace(EMP_TYPE, " ").replace(/\s{2,}/g, " ").trim();
  return { dates, rest, employmentType };
}

function splitRoleCompany(rest) {
  const seps = [" | ", " – ", " - ", " @ ", ", "];
  for (const sep of seps) {
    if (rest.includes(sep)) {
      const parts = rest.split(sep).map((p) => p.trim()).filter(Boolean);
      if (parts.length >= 2) {
        const [a, b] = [parts[0], parts[1]];
        if (detectRoleLine(a) && !detectRoleLine(b)) return { role: a, company: b, remainder: parts.slice(2).join(" ") };
        if (!detectRoleLine(a) && detectRoleLine(b)) return { role: b, company: a, remainder: parts.slice(2).join(" ") };
        if (ROLE_WORD.test(a) && !ROLE_WORD.test(b)) return { role: a, company: b, remainder: parts.slice(2).join(" ") };
        return { role: a, company: b, remainder: parts.slice(2).join(" ") };
      }
    }
  }
  return { role: "", company: "", remainder: rest };
}

function parseExperienceBlocks(lines) {
  const experiences = [];
  const orphanAchievements = [];

  /** @type {{ jobTitle: string, company: string, dates: string, employmentType: string, description: string, achievements: string[], technologies: string[] } | null} */
  let current = null;

  const flush = () => {
    if (!current) return;
    const role = stripInlineContact(current.jobTitle).replace(/^[,|\s-]+|[,|\s-]+$/g, "").trim();
    const comp = stripInlineContact(current.company).replace(/^[,|\s-]+|[,|\s-]+$/g, "").trim();
    if ((role || comp) && !detectContactBlock(role) && !detectContactBlock(comp)) {
      if (!isResumeSectionHeading(role) && !detectExecutiveSummary(role)) {
        experiences.push({
          ...current,
          jobTitle: role.slice(0, 120),
          company: comp.slice(0, 120),
          achievements: dedupeStrings(current.achievements).slice(0, 12),
          description: stripInlineContact(current.description).slice(0, 500),
        });
      }
    }
    current = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (isResumeSectionHeading(line)) {
      flush();
      continue;
    }

    if (detectAchievementBullet(line)) {
      const cleaned = stripInlineContact(line.replace(/^[-*•\u2022]\s*/, "").trim());
      if (cleaned.length < 8) continue;
      if (current) current.achievements.push(cleaned);
      else orphanAchievements.push(cleaned);
      continue;
    }

    const datesOnLine = extractDatesFromLine(line);
    const { rest, employmentType } = parseExperienceLineMeta(line);

    if (datesOnLine) {
      flush();
      const split = splitRoleCompany(rest);
      let role = split.role;
      let company = split.company;
      let description = split.remainder || "";
      if (!role && rest) {
        const comma = rest.split(",").map((x) => x.trim());
        if (comma.length >= 2) {
          role = comma[0];
          company = comma[1];
        } else {
          role = rest;
        }
      }
      current = {
        jobTitle: role,
        company,
        dates: datesOnLine,
        employmentType,
        description,
        achievements: [],
        technologies: [],
      };
      continue;
    }

    if (detectRoleLine(line)) {
      const next = lines[i + 1] || "";
      const nextDates = extractDatesFromLine(next);
      if (detectCompanyLine(next) && !nextDates && !detectAchievementBullet(next)) {
        flush();
        current = {
          jobTitle: stripInlineContact(line),
          company: stripInlineContact(next),
          dates: "",
          employmentType: (line + " " + next).match(EMP_TYPE)?.[0] || "",
          description: "",
          achievements: [],
          technologies: [],
        };
        i += 1;
        const after = lines[i + 1] || "";
        const d = extractDatesFromLine(after);
        if (d && !detectRoleLine(after)) {
          current.dates = d;
          i += 1;
        }
        continue;
      }

      if (nextDates && !detectRoleLine(next)) {
        flush();
        current = {
          jobTitle: stripInlineContact(line),
          company: stripInlineContact(next.replace(nextDates, "").trim()),
          dates: nextDates,
          employmentType: "",
          description: "",
          achievements: [],
          technologies: [],
        };
        i += 1;
        continue;
      }

      flush();
      current = {
        jobTitle: stripInlineContact(line),
        company: "",
        dates: "",
        employmentType: "",
        description: "",
        achievements: [],
        technologies: [],
      };
      continue;
    }

    if (current && line.length > 30 && !detectContactBlock(line)) {
      current.description = [current.description, stripInlineContact(line)].filter(Boolean).join(" ").trim();
    }
  }

  flush();
  return { experiences, orphanAchievements };
}

function extractExperiencesFromSection(lines, spans) {
  const expLines = spans.experience ? sliceSection(lines, spans.experience) : [];
  if (!expLines.length) {
    return { experiences: [], orphanAchievements: [] };
  }
  return parseExperienceBlocks(expLines);
}

function collectSkillsFromSection(lines) {
  const out = [];
  for (const line of lines) {
    if (isResumeSectionHeading(line)) continue;
    const parts = line.split(/[,;|•]/).map((x) => x.trim()).filter((x) => x.length > 1 && x.length < 60);
    out.push(...parts);
  }
  return out;
}

function gatherCertificationLineTuples(lines, spans) {
  /** @type {{ line: string, section: string }[]} */
  const tuples = [];
  const certBody = spans.certifications ? sliceSection(lines, spans.certifications) : [];
  for (const line of certBody) tuples.push({ line, section: "certifications" });

  const eduBody = spans.education ? sliceSection(lines, spans.education) : [];
  for (const line of eduBody) {
    if (detectCertificationName(line)) tuples.push({ line, section: "education" });
  }

  const exp = spans.experience;
  lines.forEach((line, i) => {
    if (exp && i >= exp.start && i < exp.end) return;
    if (isResumeSectionHeading(line)) return;
    if (!detectCertificationName(line)) return;
    tuples.push({ line, section: "inferred" });
  });
  return tuples;
}

function extractCertObjects(lineTuples) {
  const out = [];
  for (const { line, section } of lineTuples) {
    const raw = String(line || "").trim();
    if (!raw || !detectCertificationName(raw)) continue;
    const issuer = detectCertificationIssuer(raw) || "";
    const expirationDate = detectCertificationExpiration(raw) || "";
    const level = detectCertificationLevel(raw) || "";
    const vendorCat = detectCertificationVendorCategory(raw) || "Professional";
    const name = raw.replace(/^[-*•\s]+/, "").slice(0, 160);
    out.push({
      name,
      issuer,
      date: "",
      expirationDate,
      category: level || vendorCat,
      _sourceSection: section,
    });
  }
  return dedupeObjects(out, (c) => c.name);
}

function extractProjectsFromSection(projectLines, globalLines) {
  const fromSection = projectLines.filter((l) => detectRealProjectName(l));
  const fromGlobal = globalLines.filter((l) => detectRealProjectName(l) && !detectCertificationName(l));
  const names = dedupeStrings([...fromSection, ...fromGlobal]);
  return names.map((name) => ({ name, description: "" }));
}

function extractEducationLines(lines) {
  return dedupeStrings(lines.filter((l) => l.length >= 4 && l.length < 120).slice(0, 8));
}

function extractMetricsFromText(text) {
  const metricMatches = String(text || "").match(
    /(?:\d+(?:\.\d+)?%|\$?\d+(?:,\d{3})*(?:\.\d+)?\s?(?:k|m|million|billion)|\d[\d,]*(?:\.\d+)?\s?(?:users|clients|customers|hours|days|weeks|months|projects|tickets|sales|leads|reports))/gi,
  );
  return dedupeStrings(metricMatches || []).slice(0, 12);
}

// ─── Public API ───────────────────────────────────────────────────────────────

export function parseResumeText(rawText) {
  const debug = parserDebugEnabled();
  if (debug) console.groupCollapsed("[resumeParser] trace");

  // Stage 1 — Raw text cleanup
  const cleanText = normalizeResumeText(rawText);
  const lines = getMeaningfulLines(cleanText);
  logParserStage("Stage 1", { charCount: cleanText.length, lineCount: lines.length });

  // Stage 2 — Section detection
  const spans = detectSectionSpans(lines);

  // Stage 3 — Entity extraction
  const contact = extractContactFromLines(lines.slice(0, 30));
  const summaryBody = extractSummaryBody(lines, spans);
  const skillSectionLines = spans.skills ? sliceSection(lines, spans.skills) : [];
  const projectSectionLines = spans.projects ? sliceSection(lines, spans.projects) : [];
  const highlightSectionLines = spans.highlights ? sliceSection(lines, spans.highlights) : [];

  const dictSkills = extractSkillsFromText(cleanText);
  const sectionSkills = collectSkillsFromSection(skillSectionLines);
  const mergedSkillCandidates = [...dictSkills, ...sectionSkills, ...extractSoftSkillsFromText(cleanText)];

  const { experiences: rawExp, orphanAchievements } = extractExperiencesFromSection(lines, spans);
  const certifications = extractCertObjects(gatherCertificationLineTuples(lines, spans));

  const projects = extractProjectsFromSection(projectSectionLines, lines);

  const highlightFromSection = highlightSectionLines
    .map((l) => stripInlineContact(l.replace(/^[-*•\u2022]\s*/, "").trim()))
    .filter((l) => l.length > 10);

  const careerHighlights = dedupeStrings([
    ...highlightFromSection,
    ...orphanAchievements,
  ]).filter((h) => !detectContactBlock(h));

  const educationLines = spans.education
    ? extractEducationLines(sliceSection(lines, spans.education))
    : [];

  // Stage 4–5 — Dedupe experiences; strip garbage
  const experiences = dedupeObjects(
    rawExp
      .map((e) => ({
        ...e,
        jobTitle: e.jobTitle || "",
        company: e.company || "",
        description: e.description || "",
      }))
      .filter((e) => (e.jobTitle || e.company) && e.jobTitle !== "0" && e.company !== "0")
      .map((e) => ({
        jobTitle: stripInlineContact(e.jobTitle).slice(0, 120),
        company: stripInlineContact(e.company).slice(0, 120),
        dates: e.dates || "",
        employmentType: e.employmentType || "",
        description: stripInlineContact(e.description).slice(0, 500),
        achievements: (e.achievements || []).filter((a) => a && a !== "0" && !detectContactBlock(a)),
        technologies: e.technologies || [],
      })),
    (e) => `${e.jobTitle}|${e.company}|${e.dates}`,
  ).slice(0, 12);

  const skillsMerged = dedupeSkillsBySemanticMeaning(mergedSkillCandidates).slice(0, 60);
  const softSkills = extractSoftSkillsFromText(cleanText);

  const profile = buildProfileSummary(summaryBody, experiences, skillsMerged, contact);

  const result = {
    rawText: String(rawText || ""),
    cleanText,
    skills: skillsMerged,
    softSkills,
    profile,
    profilePlain: stripSummaryHeadingPrefix(summaryBody.slice(0, 1200)),
    experiences,
    education: educationLines,
    certifications,
    projects,
    careerHighlights,
    keywords: extractKeywordsFromText(cleanText),
    metrics: extractResumeMetrics(cleanText),
    uploadedAt: new Date().toISOString(),
    _contact: contact,
    _parserConfidence: computeParserConfidence(experiences, summaryBody, skillsMerged),
  };

  if (debug) {
    console.table(
      Object.entries(spans).map(([k, v]) => ({ section: k, start: v.start, end: v.end })),
    );
    console.log("[resumeParser] Stage 3 contact", contact);
    console.log("[resumeParser] Stage 5 experiences", experiences);
    console.log("[resumeParser] careerHighlights", careerHighlights);
    console.log("[resumeParser] Stage 6 assembly", {
      experienceCount: experiences.length,
      highlightCount: careerHighlights.length,
      certificationCount: certifications.length,
      projectCount: projects.length,
      skillCount: skillsMerged.length,
      parserConfidence: result._parserConfidence,
    });
    console.groupEnd();
  }

  return result;
}

function computeParserConfidence(experiences, summary, skills) {
  let score = 0.35;
  if (summary && summary.length > 40) score += 0.2;
  if (experiences.length) score += Math.min(0.35, experiences.length * 0.08);
  if (skills.length) score += Math.min(0.15, skills.length * 0.01);
  return Math.min(0.98, Math.round(score * 100) / 100);
}

function looksLikeConcatenatedProfileText(s) {
  const t = String(s || "").trim();
  if (t.length < 55) return false;
  const words = t.split(/\s+/);
  if (words.length > 22 && !/[.!?]/.test(t)) return true;
  const caps = words.filter((w) => /^[A-Z][a-z]+$/.test(w)).length;
  if (caps >= 14 && words.length < caps * 2.2) return true;
  if (/\b(graduate|university|bachelor|master|mba)\b/i.test(t) && /\b(google|certificate|project management)\b/i.test(t) && !/[.!?]/.test(t)) {
    return true;
  }
  return false;
}

function buildProfileSummary(summaryBody, experiences, skills, contact) {
  let base = stripSummaryHeadingPrefix(String(summaryBody || "").replace(/\s+/g, " ").trim());
  base = stripInlineContact(base);
  if (base.length > 600) base = base.slice(0, 600) + "…";
  if (looksLikeConcatenatedProfileText(base)) base = "";

  const yearsHint = inferYearsFromExperiences(experiences);
  const topSkills = skills.slice(0, 4).join(", ");
  const leadership = experiences.some((e) => /\b(director|vp|chief|head|president|executive)\b/i.test(e.jobTitle));

  if (!base || base.length < 40) {
    const parts = [];
    const domain = inferDomain(skills, experiences);
    if (leadership) {
      parts.push(`Executive leader with depth across ${domain || "operations and strategy"}.`);
    } else if (yearsHint) {
      parts.push(yearsHint.replace(/\.$/, ""));
    } else {
      parts.push(`Professional with experience across ${domain || "multiple business functions"}.`);
    }
    if (topSkills) parts.push(`Core capability signals include ${topSkills}.`);
    return parts.join(" ").replace(/\s+/g, " ").trim().slice(0, 420) || "Professional with a diverse background; see experience and skills for detail.";
  }

  const sentences = base.match(/[^.!?]+[.!?]+/g) || [base];
  const picked = sentences.map((s) => s.trim()).filter((s) => s.length > 20).slice(0, 3);
  let out = picked.join(" ");
  if (out.length < 80 && yearsHint) out = `${yearsHint} ${out}`.trim();
  if (topSkills && out.length < 200) out = `${out} Core strengths: ${topSkills}.`.trim();
  return out.replace(/\s+/g, " ").trim().slice(0, 520);
}

function inferYearsFromExperiences(experiences) {
  const n = (experiences || []).length;
  if (n >= 6) return "Seasoned professional with extensive multi-role experience.";
  if (n >= 3) return "Professional with solid progression across multiple roles.";
  if (n >= 1) return "";
  return "";
}

function inferDomain(skills, experiences) {
  const blob = [...(skills || []), ...(experiences || []).map((e) => e.jobTitle)].join(" ").toLowerCase();
  if (/\b(data|sql|python|analytics)\b/.test(blob)) return "data and analytics";
  if (/\b(software|engineer|developer|react|javascript)\b/.test(blob)) return "software engineering";
  if (/\b(account|accountant|finance|gaap|ledger|tax|audit)\b/.test(blob)) return "finance and accounting";
  if (/\b(business administration|mba|strategy|executive)\b/.test(blob)) return "business strategy and administration";
  if (/\b(support|customer|crm)\b/.test(blob)) return "customer operations";
  if (/\b(operations|supply|logistics)\b/.test(blob)) return "operations";
  return "their field";
}

export function extractResumeSkills(text) {
  return extractSkillsFromText(text);
}

export function extractResumeProfile(text) {
  const parsed = parseResumeText(text);
  return parsed.profile || parsed.profilePlain || "";
}

export function extractResumeExperiences(text) {
  return parseResumeText(text).experiences;
}

export function extractResumeEducation(text) {
  return parseResumeText(text).education;
}

export function extractResumeCertifications(text) {
  return parseResumeText(text).certifications;
}

export function extractResumeProjects(text) {
  return parseResumeText(text).projects;
}

export function extractResumeMetrics(text) {
  const metricMatches = String(text || "").match(
    /(?:\d+(?:\.\d+)?%|\$?\d+(?:,\d{3})*(?:\.\d+)?\s?(?:k|m|million|billion)|\d[\d,]*(?:\.\d+)?\s?(?:users|clients|customers|hours|days|weeks|months|projects|tickets|sales|leads|reports))/gi,
  );

  return dedupeStrings(metricMatches || []).slice(0, 12);
}
