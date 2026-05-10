/**
 * dataNormalizer.js — Data normalization layer
 *
 * Transforms messy parsed resume text into structured clean objects.
 * This layer runs BEFORE rendering to ensure clean, consistent data.
 *
 * Goals:
 * - Detect and separate role titles, company names, dates, achievements, metrics, skills
 * - Remove duplicate text, keyword spam, giant merged strings
 * - Remove labels accidentally included inside content (WORK EXPERIENCE, SKILLS, etc.)
 * - Extract contact info from experience titles and move to profile
 * - Normalize data structures for consistent rendering
 */

// ─── Contact / section heuristics (exports below) ─────────────────────────────

/**
 * Checks if text is likely a section label.
 */
export function isSectionLabel(text) {
  const labels = [
    "work experience", "skills", "projects", "education",
    "certifications", "achievements", "responsibilities",
    "executive summary", "professional summary", "profile",
    "objective", "career objective", "contact information",
    "work history", "employment history", "professional experience",
    "career highlights", "summary",
  ];
  const lower = text.toLowerCase().trim();
  return labels.some(label => lower === label || lower.startsWith(label + ":") || lower.startsWith(label + " -"));
}

/**
 * Checks if text is likely an achievement bullet.
 */
export function isLikelyAchievement(text) {
  if (!text || typeof text !== "string") return false;
  const lower = text.toLowerCase();
  const achievementIndicators = [
    "led", "managed", "developed", "implemented", "created",
    "increased", "decreased", "reduced", "improved", "achieved",
    "delivered", "launched", "built", "designed", "coordinated",
    "oversaw", "directed", "executed", "drove", "spearheaded",
    "%", "percent", "million", "billion", "k", "revenue"
  ];
  return achievementIndicators.some(indicator => lower.startsWith(indicator + " ") || lower.includes(" " + indicator + " "));
}

/**
 * Checks if text is likely a project name.
 */
export function isLikelyProjectName(text) {
  if (!text || typeof text !== "string") return false;
  const lower = text.toLowerCase();
  
  // Not a project if it's an achievement
  if (isLikelyAchievement(text)) return false;
  
  // Not a project if it contains section labels
  if (isSectionLabel(text)) return false;
  
  // Not a project if it's award text
  if (/^(award|winner|recognition|honor|prize)/i.test(lower)) return false;
  
  // Likely a project if it contains project keywords
  const projectKeywords = ["project", "system", "platform", "application", "app", "tool", "portal", "dashboard", "website", "api", "service"];
  return projectKeywords.some(keyword => lower.includes(keyword));
}

/**
 * Extracts contact information from text.
 * Returns object with email, phone, location, linkedin if found.
 */
export function extractContactInfo(text) {
  if (!text || typeof text !== "string") return { email: "", phone: "", location: "", linkedin: "" };
  
  const result = { email: "", phone: "", location: "", linkedin: "" };
  
  // Email pattern
  const emailMatch = text.match(/[\w\.-]+@[\w\.-]+\.\w+/i);
  if (emailMatch) result.email = emailMatch[0];
  
  // Phone pattern (various formats)
  const phoneMatch = text.match(/(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/);
  if (phoneMatch) result.phone = phoneMatch[0];
  
  // Location pattern (city, state or city, country)
  const locationMatch = text.match(/(?:[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?,\s*[A-Z]{2}|[A-Z][a-z]+,\s*[A-Z][a-z]+)/);
  if (locationMatch) result.location = locationMatch[0];
  
  // LinkedIn pattern
  const linkedinMatch = text.match(/linkedin\.com\/in\/[\w-]+/i);
  if (linkedinMatch) result.linkedin = linkedinMatch[0];
  
  return result;
}

/**
 * Strips contact information from text.
 * Removes email, phone, location, and LinkedIn references.
 */
export function stripContactInfo(text) {
  if (!text || typeof text !== "string") return "";
  
  let cleaned = text;
  
  // Remove email
  cleaned = cleaned.replace(/[\w.-]+@[\w.-]+\.\w+/gi, "");
  
  // Remove phone numbers
  cleaned = cleaned.replace(/(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g, "");
  
  // Remove LinkedIn URLs
  cleaned = cleaned.replace(/linkedin\.com\/in\/[\w-]+/gi, "");

  // Remove generic URLs (executive headers often inline portfolio / contact links)
  cleaned = cleaned.replace(/https?:\/\/[^\s<>"']+/gi, "");
  cleaned = cleaned.replace(/\bwww\.[^\s<>"']+/gi, "");
  
  // Clean up extra spaces and punctuation
  cleaned = cleaned.replace(/\s+/g, " ").trim();
  cleaned = cleaned.replace(/[,;\s|]+$/, "");
  cleaned = cleaned.replace(/^[,;\s|]+/, "");
  
  return cleaned;
}

/**
 * Single-line resume labels (job titles, etc.): strip contact noise and headings.
 */
export function cleanResumeLabel(text) {
  let t = cleanText(text);
  t = stripContactInfo(t);
  t = removeSectionLabels(t);
  return truncateToSentence(t, 14);
}

// ─── Profile Normalization ──────────────────────────────────────────────────────

/**
 * Normalizes profile data to prevent giant keyword blocks.
 * Extracts concise headline, summary, and key strengths.
 * Extracts contact info from various fields and removes it from experience.
 */
/**
 * True when the profile card should render meaningful content (not an empty shell).
 */
export function profileHasRenderableCard(profile) {
  if (!profile || typeof profile !== "object") return false;
  const name = cleanText(profile.name || profile.fullName || "");
  const headline = cleanText(profile.headline || profile.professionalHeadline || "");
  const summary = cleanText(profile.summary || profile.professionalSummary || "");
  const hasContact = Boolean(
    cleanText(profile.email || profile.contactInformation?.email || "") ||
      cleanText(profile.phone || profile.contactInformation?.phone || "") ||
      cleanText(profile.location || profile.contactInformation?.location || "") ||
      cleanText(profile.linkedin || profile.portfolio || profile.website || ""),
  );
  if (summary.length >= 28) return true;
  if (headline.length >= 6 && (name || summary.length >= 12 || hasContact)) return true;
  if (name.length >= 2 && hasContact) return true;
  if (name.length >= 2 && headline.length >= 6) return true;
  return false;
}

function looksLikeConcatenatedResumeSummary(text) {
  const t = String(text || "").trim();
  if (t.length < 55) return false;
  const words = t.split(/\s+/);
  if (words.length > 22 && !/[.!?]/.test(t)) return true;
  const caps = words.filter((w) => /^[A-Z][a-z]+$/.test(w)).length;
  if (caps >= 14 && words.length < caps * 2.2) return true;
  if (/\b(graduate|bachelor|master|mba)\b/i.test(t) && /\b(google|certificate|project management)\b/i.test(t) && !/[.!?]/.test(t)) {
    return true;
  }
  return false;
}

function synthesizeExecutiveProfileSummary(profile, keyStrengths) {
  const seniority = cleanText(profile.seniority || profile.seniorityLevel || "");
  const years = cleanText(profile.yearsOfExperience || "");
  const headline = cleanText(profile.headline || profile.professionalHeadline || "");
  const name = cleanText(profile.name || profile.fullName || "");
  const blob = [headline, name, ...(keyStrengths || [])].join(" ").toLowerCase();
  const leadership = /\b(director|vp|vice president|chief|executive|president|head of)\b/i.test(blob);
  const domain =
    /\b(account|finance|gaap|audit)\b/i.test(blob) ? "finance and accounting" :
    /\b(software|engineer|developer)\b/i.test(blob) ? "technology delivery" :
    /\b(operations|supply|logistics)\b/i.test(blob) ? "operations" :
    /\b(data|analytics|sql)\b/i.test(blob) ? "data and analytics" :
    "strategy and business operations";
  const bits = [];
  if (leadership) bits.push(`${seniority || "Executive"} professional with a track record in ${domain}.`);
  else bits.push(`Results-driven professional with strengths in ${domain}.`);
  if (years) bits.push(`Approximately ${years} of progressive experience.`);
  const top = (keyStrengths || []).slice(0, 5).filter(Boolean).join(", ");
  if (top) bits.push(`Highlighted themes: ${top}.`);
  return extractConciseSummary(bits.join(" "), 2, 3);
}

export function normalizeProfileData(profile) {
  if (!profile || typeof profile !== "object") {
    return {
      name: "", headline: "", summary: "", keyStrengths: [], email: "", phone: "", location: "", linkedin: "", portfolio: "",
      years: "", seniority: "",
    };
  }

  const name = cleanText(profile.name || profile.fullName || "");
  const rawHeadline = profile.professionalHeadline || profile.headline || "";
  const rawSummary = profile.summary || profile.professionalSummary || "";
  const rawSkills = profile.skills || profile.keySkills || [];
  const years = cleanText(profile.yearsOfExperience || "");
  const seniority = cleanText(profile.seniority || profile.seniorityLevel || "");
  
  // Extract contact info from all available fields
  const contactFromHeadline = extractContactInfo(rawHeadline);
  const contactFromSummary = extractContactInfo(rawSummary);
  
  // Merge contact info, prioritizing explicit fields
  const email = cleanText(profile.email || profile.contactInformation?.email || contactFromHeadline.email || contactFromSummary.email || "");
  const phone = cleanText(profile.phone || profile.contactInformation?.phone || contactFromHeadline.phone || contactFromSummary.phone || "");
  const location = cleanText(profile.location || profile.contactInformation?.location || contactFromHeadline.location || contactFromSummary.location || "");
  const linkedin = cleanText(profile.portfolio || profile.website || profile.linkedin || contactFromHeadline.linkedin || contactFromSummary.linkedin || "");
  
  // Clean headline: remove contact info, labels, and keyword stuffing
  let headline = cleanText(rawHeadline);
  headline = stripContactInfo(headline);
  headline = removeSectionLabels(headline);
  headline = truncateToSentence(headline, 15);

  let keyStrengths = [];
  if (Array.isArray(rawSkills)) {
    keyStrengths = rawSkills.slice(0, 8).map(s => cleanText(s)).filter(Boolean);
  } else if (typeof rawSkills === "string") {
    keyStrengths = extractKeywordsFromText(rawSkills).slice(0, 8);
  }
  if (keyStrengths.length < 3 && rawSummary) {
    keyStrengths = extractKeywordsFromText(rawSummary).slice(0, 8);
  }
  
  // Clean summary: extract 2-4 meaningful sentences, remove contact info
  let summary = cleanText(rawSummary);
  summary = stripContactInfo(summary);
  summary = removeSectionLabels(summary);
  summary = stripExecutiveSummaryLabels(summary);
  summary = extractConciseSummary(summary, 2, 4);
  summary = synthesizeReadableSummary(summary, name, keyStrengths, years, seniority);

  if (looksLikeConcatenatedResumeSummary(summary)) {
    summary = synthesizeExecutiveProfileSummary(profile, keyStrengths);
  }

  if (keyStrengths.length < 3 && summary) {
    keyStrengths = extractKeywordsFromText(summary).slice(0, 8);
  }

  return {
    name,
    headline,
    summary,
    keyStrengths,
    email,
    phone,
    location,
    linkedin,
    portfolio: cleanText(profile.portfolio || profile.website || linkedin || ""),
    years,
    seniority,
  };
}

// ─── Experience Normalization ───────────────────────────────────────────────────

/**
 * Normalizes experience data to separate role, company, dates, achievements.
 * Detects and removes malformed role names that are actually headings.
 * Strips contact info from titles and descriptions.
 */
export function normalizeExperience(experience) {
  if (!Array.isArray(experience)) return [];

  return experience
    .filter(exp => exp && typeof exp === "object")
    .map(exp => {
      const rawTitle = exp.jobTitle || exp.title || exp.role || "";
      const rawCompany = exp.company || exp.companyName || "";
      const rawDates = exp.employmentDates || exp.dates || exp.period || "";
      const rawDescription = exp.description || exp.briefDescription || "";
      const rawAchievements = exp.achievements || exp.achievementsMetrics || [];
      const rawResponsibilities = exp.responsibilities || [];
      const rawTechnologies = exp.technologies || exp.technologiesUsed || [];
      const employmentType = cleanText(exp.employmentType || exp.employmentTypeLabel || "");

      // Clean and separate title from company, removing contact info
      let title = cleanJobTitle(rawTitle);
      if (title === "0" || title === "00") title = "";

      const company = cleanCompanyName(rawCompany);
      const dates = cleanDates(rawDates);

      // Drop standalone achievement bullets mistaken for job rows
      if (title && isLikelyAchievement(title) && !company && !dates) {
        return null;
      }

      // Clean description: remove labels, contact info, and keyword spam
      let description = cleanText(rawDescription);
      description = stripContactInfo(description);
      description = removeSectionLabels(description);
      description = removeKeywordSpam(description);
      if (description === "0") description = "";

      // Normalize achievements and responsibilities, removing contact info
      const achievements = normalizeBulletPoints(rawAchievements).map(a => stripContactInfo(a)).filter(a => a !== "0");
      const responsibilities = normalizeBulletPoints(rawResponsibilities).map(r => stripContactInfo(r)).filter(r => r !== "0");
      const technologies = normalizeBulletPoints(rawTechnologies);

      // Combine achievements + responsibilities for display (achievements first)
      const allBullets = [...new Set([...achievements, ...responsibilities])]
        .filter(b => b && b !== "0" && !isSectionLabel(b));

      const metricBadges = extractMetricBadgesFromBullets(allBullets);

      // Skip if title is actually contact info or section label
      if (title && isSectionLabel(title)) return null;
      if (title && (title.includes("@") || /\d{3}[-.\s]?\d{3}[-.\s]?\d{4}/.test(title))) return null;
      if (title && isLikelyAchievement(title) && title.length > 52) return null;

      // Skip if no meaningful content
      if (!title && !company) return null;

      return {
        title,
        company,
        dates,
        employmentDates: dates,
        employmentType,
        description,
        achievements: allBullets,
        technologies,
        metricBadges,
      };
    })
    .filter(Boolean);
}

// ─── Projects Normalization ─────────────────────────────────────────────────────

/**
 * Normalizes project data to separate project name, description, awards, technologies.
 * Detects and separates award text from project names.
 * Filters out items that are actually achievements, not projects.
 */
export function normalizeProjects(projects) {
  if (!Array.isArray(projects)) return [];

  return projects
    .filter(proj => proj && typeof proj === "object")
    .map(proj => {
      const rawName = proj.name || proj.title || "";
      const rawDescription = proj.description || "";
      const rawOutcomes = proj.outcomes || proj.results || proj.achievements || [];
      const rawTechnologies = proj.technologies || proj.techStack || [];
      const rawLinks = proj.links || proj.urls || proj.repositories || [];

      // Clean project name: detect if it's actually award text or achievement
      const name = cleanProjectName(rawName);

      if (name && /\b(certified|certificate|project management professional|PMP)\b/i.test(name)) return null;
      
      // Skip if name is actually an achievement or section label
      if (name && isLikelyAchievement(name)) return null;
      if (name && isSectionLabel(name)) return null;

      // Clean description
      let description = cleanText(rawDescription);
      description = stripContactInfo(description);
      description = removeSectionLabels(description);
      description = removeKeywordSpam(description);
      if (description && isLikelyAchievement(description) && description.length > 90 && !/\b(system|platform|dashboard|app)\b/i.test(description)) {
        return null;
      }

      // Separate awards from outcomes
      const { outcomes, awards } = separateAwards(rawOutcomes);

      // Normalize technologies
      const technologies = normalizeBulletPoints(rawTechnologies);

      // Normalize links
      const links = normalizeBulletPoints(rawLinks);

      // Skip if no meaningful content or name is empty
      if (!name) return null;

      return {
        name,
        description,
        outcomes,
        awards,
        technologies,
        links,
      };
    })
    .filter(Boolean);
}

// ─── Skills Normalization ────────────────────────────────────────────────────────

/**
 * Normalizes skills data into categorized structure.
 * Removes duplicates and keyword spam.
 */
export function normalizeSkills(skills) {
  if (!skills || typeof skills !== "object") {
    return { flat: [], byCategory: {} };
  }

  const flat = [];
  const byCategory = {};

  // Handle flat skills array
  if (Array.isArray(skills)) {
    flat.push(...skills.map(s => cleanText(s)).filter(Boolean));
  } else if (typeof skills === "string") {
    flat.push(...extractKeywordsFromText(skills));
  }

  // Handle categorized skills
  const categories = [
    "technical", "technicalSkills", "coreCompetencies",
    "tools", "toolsFrameworks",
    "frameworks",
    "languages", "programmingLanguages",
    "soft", "softSkills",
    "design", "designSkills",
    "databases",
    "cloudPlatforms",
    "devops",
    "testing",
    "methodologies",
    "other"
  ];

  categories.forEach(cat => {
    const catSkills = skills[cat];
    if (Array.isArray(catSkills)) {
      byCategory[cat] = catSkills.map(s => cleanText(s)).filter(Boolean);
    }
  });

  // Dedupe flat skills
  const dedupedFlat = [...new Set(flat)];

  return {
    flat: dedupedFlat,
    byCategory,
  };
}

// ─── Education Normalization ─────────────────────────────────────────────────────

/**
 * Normalizes education data to clean school names, degrees, dates.
 * Removes duplicate degree text.
 */
export function normalizeEducation(education) {
  if (!Array.isArray(education)) return [];

  return education
    .filter(edu => edu && typeof edu === "object")
    .map(edu => {
      const rawInstitution = edu.institution || edu.school || "";
      const rawDegree = edu.degree || "";
      const rawField = edu.fieldOfStudy || edu.major || "";
      const rawDate = edu.graduationDate || edu.date || "";

      const institution = cleanInstitutionName(rawInstitution);
      const degree = cleanDegreeName(rawDegree);
      const field = cleanText(rawField);
      const date = cleanDates(rawDate);

      // Skip if no meaningful content
      if (!institution && !degree) return null;

      return {
        institution,
        degree,
        field,
        date,
      };
    })
    .filter(Boolean);
}

// ─── Certificates Normalization ──────────────────────────────────────────────────

/**
 * Normalizes certificate data to clean names, issuers, dates.
 */
export function normalizeCertificates(certificates) {
  if (!Array.isArray(certificates)) return [];

  return certificates
    .filter(cert => cert && typeof cert === "object")
    .map(cert => {
      const rawName = cert.name || cert.title || cert.certificate || "";
      const rawIssuer = cert.issuer || cert.organization || "";
      const rawDate = cert.date || cert.issueDate || "";

      const name = cleanText(rawName);
      const issuer = cleanText(rawIssuer);
      const date = cleanDates(rawDate);

      // Skip if no meaningful content
      if (!name) return null;

      return {
        name,
        issuer,
        date,
        expirationDate: cleanText(cert.expirationDate || cert.expires || cert.validUntil || ""),
        category: cleanText(cert.category || cert.badge || ""),
        _sourceSection: cleanText(cert._sourceSection || ""),
      };
    })
    .filter(Boolean);
}

/**
 * Career highlights: orphan achievements / executive wins (not experience rows).
 */
export function normalizeCareerHighlights(items) {
  if (!Array.isArray(items)) return [];
  const out = [];
  const seen = new Set();
  for (const item of items) {
    const text = stripContactInfo(cleanText(typeof item === "string" ? item : item.text || item.title || item.summary || ""));
    if (!text || text.length < 12 || text === "0") continue;
    if (isSectionLabel(text)) continue;
    if (/@|https?:|www\.|linkedin\./i.test(text)) continue;
    const key = text.toLowerCase().replace(/\s+/g, " ");
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(text);
  }
  return out.slice(0, 24);
}

// ─── Helper Functions ───────────────────────────────────────────────────────────

function cleanText(text) {
  if (text === null || text === undefined) return "";
  return String(text).trim().replace(/\s+/g, " ");
}

function removeSectionLabels(text) {
  const labels = [
    "WORK EXPERIENCE", "EXPERIENCE", "WORK HISTORY",
    "SKILLS", "TECHNICAL SKILLS", "CORE COMPETENCIES",
    "PROJECTS", "ACADEMIC PROJECTS",
    "EDUCATION", "ACADEMIC BACKGROUND",
    "CERTIFICATIONS", "CERTIFICATES",
    "SUMMARY", "PROFESSIONAL SUMMARY",
    "OBJECTIVE", "CAREER OBJECTIVE",
    "ACHIEVEMENTS", "KEY ACHIEVEMENTS",
    "RESPONSIBILITIES", "KEY RESPONSIBILITIES",
  ];
  let cleaned = text;
  labels.forEach(label => {
    const regex = new RegExp(`^\\s*${label}\\s*:?\\s*`, "gi");
    cleaned = cleaned.replace(regex, "");
  });
  return cleaned.trim();
}

function removeKeywordSpam(text) {
  // Remove excessive keyword repetition (e.g., "Customer Support, Support, Customer Support")
  const words = text.split(/[,\s]+/);
  const seen = new Set();
  const filtered = words.filter(word => {
    const lower = word.toLowerCase();
    if (seen.has(lower)) return false;
    seen.add(lower);
    return true;
  });
  return filtered.join(" ");
}

function extractConciseSummary(text, minSentences = 2, maxSentences = 4) {
  if (!text) return "";
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
  const meaningful = sentences.filter(s => s.trim().length > 10);
  if (meaningful.length === 0) return text;
  return meaningful.slice(0, maxSentences).join(" ").trim();
}

function truncateToSentence(text, maxWords) {
  if (!text) return "";
  const words = text.split(/\s+/);
  if (words.length <= maxWords) return text;
  return words.slice(0, maxWords).join(" ");
}

function extractKeywordsFromText(text) {
  if (!text) return [];
  // Split by common delimiters and filter
  const keywords = text.split(/[,;:\n•\-\*]+/)
    .map(k => k.trim())
    .filter(k => k.length > 2 && k.length < 50);
  return [...new Set(keywords)];
}

function cleanJobTitle(title) {
  let cleaned = cleanText(title);
  cleaned = stripContactInfo(cleaned);
  cleaned = removeSectionLabels(cleaned);
  cleaned = stripExecutiveSummaryLabels(cleaned);
  cleaned = cleaned.replace(/\b(email|e-mail|phone|tel|mobile|linkedin)\b\s*[|:]?\s*/gi, " ");
  // Remove common malformed patterns like "Metrics & Performance: KPI Management"
  cleaned = cleaned.replace(/^[\w\s&]+:\s*/i, "");
  if (isLikelyAchievement(cleaned) && cleaned.length > 90) {
    cleaned = truncateToSentence(cleaned, 8);
  }
  return truncateToSentence(cleaned, 14);
}

function stripExecutiveSummaryLabels(text) {
  return String(text || "")
    .replace(/^\s*(executive|professional)\s+summary\s*:?\s*/i, "")
    .replace(/^\s*profile\s*:?\s*/i, "")
    .trim();
}

function synthesizeReadableSummary(summary, name, keyStrengths, years, seniority) {
  let s = String(summary || "").trim();
  if (!s) return "";
  const wordCount = s.split(/\s+/).length;
  const smellsKeywordStuffed = (s.match(/,/g) || []).length > 8 && wordCount < 40;
  if (smellsKeywordStuffed || wordCount > 120) {
    const senior = cleanText(seniority || "");
    const y = cleanText(years || "");
    const top = (keyStrengths || []).slice(0, 4).join(", ");
    const bits = [];
    if (senior || y) bits.push(`${senior || "Professional"}${y ? ` with ${y}` : ""}`.trim());
    else bits.push("Experienced professional");
    if (top) bits.push(`with strengths in ${top}`);
    return extractConciseSummary(bits.join(" ") + ".", 2, 3);
  }
  return s;
}

function extractMetricBadgesFromBullets(bullets) {
  const badges = [];
  const re = /\b\d+(?:\.\d+)?%|\$\s?\d[\d,]*(?:\.\d+)?(?:\s?[kKmM])?\b|\b\d[\d,]*(?:\.\d+)?\s?(?:million|billion|k)\b/gi;
  for (const b of bullets || []) {
    const m = String(b).match(re);
    if (m) badges.push(...m.map((x) => x.trim()));
  }
  return [...new Set(badges)].filter(Boolean).slice(0, 6);
}

function cleanCompanyName(company) {
  let cleaned = cleanText(company);
  cleaned = removeSectionLabels(cleaned);
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    const first = parts[0];
    const second = parts[1] || "";
    if (/^[a-z]{2,4}$/.test(first) && /^[A-Z][a-zA-Z]+$/.test(second) && cleaned.length < 48) {
      return "";
    }
  }
  if (cleaned.length <= 2 || cleaned === "0") return "";
  return truncateToSentence(cleaned, 15);
}

function cleanDates(dates) {
  let cleaned = cleanText(dates);
  cleaned = removeSectionLabels(cleaned);
  return cleaned;
}

function cleanProjectName(name) {
  let cleaned = cleanText(name);
  cleaned = removeSectionLabels(cleaned);
  // Detect if it's award text (contains "Award", "Winner", "Recognition")
  if (/^(award|winner|recognition|honor)/i.test(cleaned)) {
    return ""; // Will be handled as award, not project name
  }
  return truncateToSentence(cleaned, 15);
}

function cleanInstitutionName(institution) {
  let cleaned = cleanText(institution);
  cleaned = removeSectionLabels(cleaned);
  return truncateToSentence(cleaned, 20);
}

function cleanDegreeName(degree) {
  let cleaned = cleanText(degree);
  cleaned = removeSectionLabels(cleaned);
  return truncateToSentence(cleaned, 15);
}

function normalizeBulletPoints(items) {
  if (!Array.isArray(items)) return [];
  return items
    .map(item => cleanText(item))
    .map(item => removeSectionLabels(item))
    .filter(item => item.length > 3)
    .filter(item => !isSectionLabel(item));
}

function separateAwards(items) {
  if (!Array.isArray(items)) return { outcomes: [], awards: [] };
  const outcomes = [];
  const awards = [];
  items.forEach(item => {
    const text = cleanText(item);
    if (/^(award|winner|recognition|honor|prize)/i.test(text)) {
      awards.push(text);
    } else {
      outcomes.push(text);
    }
  });
  return { outcomes, awards };
}
