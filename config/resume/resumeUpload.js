/**
 * resumeUpload.js
 *
 * Handles resume file upload (click + drag-and-drop).
 * After upload:
 *   1. Reads file (TXT or PDF)
 *   2. Parses basic fields
 *   3. Calls Groq for structured analysis (once per resume hash)
 *   4. Generates job suggestions (once per resume hash)
 *   5. Fires "resumeStructuredDataReady" so mlUi.js renders all sections
 *
 * Required IDs:
 *   resumeDropZone      — the drag-and-drop wrapper element
 *   resumeUploadInput   — the hidden file input
 *   deleteResumeBtn     — clears all resume data and resets UI
 */

import { parseResumeText } from "./resumeParser.js";
import { buildCategorizedSkillBuckets } from "./resumeSkillClassifier.js";
import {
  clearVisibleResumeState,
  createResumeHash,
  saveResumeData,
  saveActiveResumeHash,
  saveResumeText,
  saveStructuredResume,
  saveCanonicalResume,
  getCanonicalResume,
  clearCanonicalResume,
} from "./resumeStorage.js";
import { analyzeAndStoreResume } from "./resumeAnalyzer.js";
import { analyzeResumeWithGroqOnce, generateJobSuggestions } from "../ai/aiService.js";
import { getCurrentStructuredResume } from "./resumeStorage.js";
import { clearSuggestedJobs } from "../jobs/jobStorage.js";
import { clearNormalizationCache } from "../ml/mlService.js";
import { buildCanonicalFromGroq, buildCanonicalFromLocal } from "./canonicalModel.js";
import { generateLocalCareerIntelligence } from "./localCareerIntelligence.js";

const PDF_WORKER_URL =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
const PDF_SCRIPT_URL =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";

// ─── Init ─────────────────────────────────────────────────────────────────────

export function initResumeUpload() {
  const input = document.getElementById("resumeUploadInput");
  const dropZone = document.getElementById("resumeDropZone");
  const deleteBtn = document.getElementById("deleteResumeBtn");

  if (!input || !dropZone) {
    return;
  }

  if (input) {
    input.addEventListener("change", handleFileInputChange);
  }

  if (dropZone) {
    dropZone.addEventListener("dragenter", handleDragEnter);
    dropZone.addEventListener("dragover", handleDragOver);
    dropZone.addEventListener("dragleave", handleDragLeave);
    dropZone.addEventListener("drop", handleDrop);
    // Clicks are handled by <label for="resumeUploadInput"> — do not call input.click()
    // here; a second programmatic click breaks the file picker on some browsers.
  }

  if (deleteBtn) {
    deleteBtn.addEventListener("click", handleDeleteResume);
  }
}

// ─── Drag-and-drop handlers ───────────────────────────────────────────────────

function handleDragEnter(e) {
  e.preventDefault();
  e.stopPropagation();
}

function handleDragOver(e) {
  e.preventDefault();
  e.stopPropagation();
  const dz = document.getElementById("resumeDropZone");
  if (dz) {
    dz.classList.add(
      "border-blue-500",
      "bg-blue-50",
      "dark:bg-blue-950/20",
    );
    dz.classList.remove("border-slate-300", "dark:border-slate-700");
  }
}

function handleDragLeave(e) {
  e.preventDefault();
  e.stopPropagation();
  const dz = document.getElementById("resumeDropZone");
  if (dz && !dz.contains(e.relatedTarget)) {
    resetDropZoneStyle();
  }
}

function handleDrop(e) {
  e.preventDefault();
  e.stopPropagation();
  resetDropZoneStyle();

  const file = e.dataTransfer?.files?.[0];
  if (!file) return;

  processFile(file);
}

function handleFileInputChange(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  void processFile(file);
}

function resetDropZoneStyle() {
  const dropZone = document.getElementById("resumeDropZone");
  if (dropZone) {
    dropZone.classList.remove(
      "border-blue-500",
      "bg-blue-50",
      "dark:bg-blue-950/20",
    );
    dropZone.classList.add("border-slate-300", "dark:border-slate-700");
  }
}

// ─── File processing ──────────────────────────────────────────────────────────

async function processFile(file) {
  const ext = file.name.split(".").pop().toLowerCase();

  // Show placeholder message for unsupported types
  if (ext === "doc" || ext === "docx") {
    setStatus(
      "DOC/DOCX support is coming soon. Please upload a .txt or .pdf resume for now.",
    );
    return;
  }

  if (ext !== "txt" && ext !== "pdf" && file.type !== "text/plain" && file.type !== "application/pdf") {
    setStatus("Unsupported file type. Please upload a .txt or .pdf resume.");
    return;
  }

  try {
    clearNormalizationCache();
    setStatus(`Reading ${file.name}…`);
    showLoadingText();

    const rawText = await readResumeFile(file);
    const resumeData = parseResumeText(rawText);

    if (!resumeData.cleanText) {
      throw new Error("No readable resume text was found in this file.");
    }

    const activeHash = createResumeHash(resumeData.cleanText);
    saveActiveResumeHash(activeHash);
    clearSuggestedJobs();
    window.dispatchEvent(
      new CustomEvent("resumeUploadStarted", {
        detail: { resumeHash: activeHash },
      }),
    );

    // Save basic parsed data (legacy — kept for backward compat)
    saveResumeData(resumeData);
    const localAnalysis = analyzeAndStoreResume(resumeData.cleanText, resumeData);

    if (window.DEBUG_RESUME_ANALYZER) {
      console.log("[ResumeUpload] Raw parse complete:", Object.keys(resumeData));
    }

    // ── Groq structured analysis ──────────────────────────────────────────────
    let canonical = null;
    let groqSource = "local";

    try {
      setStatus("Analysing resume…");
      const groqResult = await analyzeResumeWithGroqOnce(resumeData.cleanText);
      const groqData = groqResult.data;
      groqSource = groqResult.source;

      // Build canonical from Groq response
      canonical = buildCanonicalFromGroq(groqData, resumeData.cleanText);

      if (groqSource === "cache") {
        setStatus("Loaded saved resume analysis.");
      } else {
        setStatus("Resume analysed and saved.");
      }

      if (window.DEBUG_RESUME_ANALYZER) {
        console.log("[ResumeUpload] Groq analysis complete, source:", groqSource);
        console.log("[ResumeUpload] Canonical object:", canonical);
      }
    } catch (groqError) {
      // Groq unavailable: generate local career intelligence
      if (window.DEBUG_RESUME_ANALYZER) {
        console.log("[ResumeUpload] Groq unavailable:", groqError.message);
        console.log("[ResumeUpload] Falling back to local analysis");
      }

      const careerIntel = generateLocalCareerIntelligence(resumeData);
      canonical = buildCanonicalFromLocal(resumeData, careerIntel, resumeData.cleanText);

      // Also save the legacy structured resume for backward compat
      const legacyStructured = buildLocalStructuredResume(resumeData, localAnalysis);
      saveResumeText(resumeData.cleanText);
      saveStructuredResume(activeHash, legacyStructured);
      groqSource = "local";
      setStatus("Using local matching because Groq is unavailable.");
    }

    // ── Save canonical (single source of truth) ───────────────────────────────
    if (canonical) {
      saveCanonicalResume(canonical);
      if (window.DEBUG_RESUME_ANALYZER) {
        console.log("[ResumeUpload] Canonical saved. Confidence:", canonical.confidence);
      }
    }

    // ── Job suggestions (legacy flow — kept for Groq-based suggestions) ──────
    const structuredResume = getCurrentStructuredResume();
    if (structuredResume) {
      try {
        const jobResult = await generateJobSuggestions(
          structuredResume,
          resumeData.cleanText,
        );
        if (jobResult.source === "local") {
          setStatus("Using local matching because Groq is unavailable.");
        }
      } catch (_) {
        // Job generation failure is non-fatal
      }
    }

    // ── Fire canonical event for the rebuilt UI ───────────────────────────────
    if (canonical) {
      try { localStorage.setItem("APPLYSMART_RESUME_VIEW_HIDDEN", "false"); } catch (_) {}
      window.dispatchEvent(
        new CustomEvent("resumeCanonicalReady", {
          detail: { canonical, source: groqSource },
        }),
      );

      // Also fire legacy event for backward compat with existing mlUi.js
      const finalStructuredResume = structuredResume || getCurrentStructuredResume();
      if (finalStructuredResume) {
        window.dispatchEvent(
          new CustomEvent("resumeStructuredDataReady", {
            detail: { structuredResume: finalStructuredResume, source: groqSource },
          }),
        );
      }
    }

    hideLoadingText();
    renderResumePreview(resumeData);
  } catch (error) {
    hideLoadingText();
    setStatus(error.message);
  } finally {
    const inp = document.getElementById("resumeUploadInput");
    if (inp) inp.value = "";
  }
}

// ─── File readers ─────────────────────────────────────────────────────────────

async function readResumeFile(file) {
  const ext = file.name.split(".").pop().toLowerCase();

  if (ext === "txt" || file.type === "text/plain") {
    return readTextFile(file);
  }

  if (ext === "pdf" || file.type === "application/pdf") {
    return readPdfFile(file);
  }

  throw new Error(
    "Unsupported resume file type. Please upload a .txt or .pdf resume.",
  );
}

function readTextFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(String(reader.result || "")));
    reader.addEventListener("error", () =>
      reject(new Error("Could not read the resume file. Please try again.")),
    );
    reader.readAsText(file);
  });
}

function buildLocalStructuredResume(resumeData, analysis) {
  const skillBuckets = buildCategorizedSkillBuckets([
    ...(resumeData.skills || []),
    ...(resumeData.softSkills || []),
  ]);

  const contact = resumeData._contact || {};

  return {
    profile: {
      fullName: extractLikelyName(resumeData),
      professionalHeadline: inferHeadlineFromExperiences(resumeData.experiences),
      summary: resumeData.profile || analysis?.summary || "",
      yearsOfExperience: "",
      seniorityLevel: inferSeniority(resumeData.experiences),
      contactInformation: {
        email: contact.email || "",
        phone: contact.phone || "",
        linkedin: contact.linkedin || "",
      },
    },
    careerHighlights: resumeData.careerHighlights || [],
    experience: (resumeData.experiences || []).map((item) => ({
      company: item.company || "",
      jobTitle: item.jobTitle || item.title || "",
      employmentDates: item.dates || "",
      employmentType: item.employmentType || "",
      description: item.description || "",
      responsibilities: [],
      achievements: item.achievements || [],
      technologies: item.technologies || [],
      companyName: item.company || "",
      briefDescription: item.description || "",
      achievementsMetrics: [],
      technologiesUsed: item.technologies || [],
    })),
    education: (resumeData.education || []).map((item) => ({
      institution: item,
      degree: "",
      fieldOfStudy: "",
      graduationDate: "",
    })),
    certifications: (resumeData.certifications || []).map((item) =>
      typeof item === "string"
        ? { name: item, issuer: "", date: "" }
        : {
            name: item.name || "",
            issuer: item.issuer || "",
            date: item.date || "",
            category: item.category || "",
          },
    ),
    projects: (resumeData.projects || []).map((item) =>
      typeof item === "string"
        ? { name: item.slice(0, 80), description: item, technologies: [] }
        : {
            name: (item.name || "").slice(0, 120),
            description: item.description || "",
            technologies: item.technologies || [],
          },
    ),
    skills: {
      technicalSkills: skillBuckets.byCategory.technical || [],
      softSkills: skillBuckets.byCategory.soft || [],
      tools: [],
      frameworks: [],
      languages: [],
      coreCompetencies: [],
      toolsFrameworks: [],
      programmingLanguages: [],
      designSkills: skillBuckets.byCategory.designUx || [],
      developmentSkills: [],
      businessOperations: skillBuckets.byCategory.businessOps || [],
      customerSupport: skillBuckets.byCategory.customerSupport || [],
      projectManagement: skillBuckets.byCategory.projectManagement || [],
    },
    suggestions: {
      suggestedRoles: [],
      suggestedJobs: [],
      resumeImprovements: [],
      suggestedRolesBasedOnResume: [],
      suggestedJobsBasedOnSkills: [],
      resumeImprovementInsights: [],
    },
    careerSignals: {},
    keywords: {
      detected: resumeData.keywords || analysis?.keywords || [],
      metrics: resumeData.metrics || [],
    },
  };
}

function extractLikelyName(resumeData) {
  const lines = String(resumeData?.cleanText || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  for (const line of lines.slice(0, 6)) {
    if (line.length > 80) continue;
    if (/@|https?:|www\.|linkedin\.com/i.test(line)) continue;
    if (/^(?:\+?\d[\d\s().-]{8,}\d)$/.test(line)) continue;
    if (/professional summary|executive summary|summary|profile|experience|skills$/i.test(line)) continue;
    if (/^[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,3}$/.test(line)) return line;
  }

  const firstLine = lines[0] || "";
  if (!firstLine || firstLine.length > 80 || /@|https?:|www\./i.test(firstLine)) {
    return "";
  }

  return firstLine;
}

function inferHeadlineFromExperiences(experiences) {
  const first = (experiences || []).find((e) => e && (e.jobTitle || e.title));
  const t = first?.jobTitle || first?.title || "";
  return t ? String(t).slice(0, 120) : "";
}

function inferSeniority(experiences) {
  const blob = JSON.stringify(experiences || []).toLowerCase();
  if (/\b(director|vp|vice president|chief|c-suite|executive)\b/.test(blob)) return "Executive";
  if (/\b(manager|head of|lead)\b/.test(blob)) return "Management";
  if (/\b(senior|sr\.)\b/.test(blob)) return "Senior IC";
  return "";
}

function readPdfFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", async () => {
      try {
        const text = await extractPdfText(reader.result);
        resolve(text);
      } catch (err) {
        reject(err);
      }
    });
    reader.addEventListener("error", () =>
      reject(new Error("Could not read the PDF file. Please try again.")),
    );
    reader.readAsArrayBuffer(file);
  });
}

async function extractPdfText(arrayBuffer) {
  const pdfjsLib = await getPdfJs();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const pageTexts = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    setStatus(`Scanning PDF page ${pageNum} of ${pdf.numPages}…`);
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    pageTexts.push(content.items.map((item) => item.str).join(" ").trim());
  }

  const text = pageTexts.join("\n\n").trim();
  if (!text) {
    throw new Error(
      "This PDF did not contain readable text. Try exporting it as text or uploading a text-based PDF.",
    );
  }
  return text;
}

async function getPdfJs() {
  if (!window.pdfjsLib) {
    await loadPdfJsScript();
  }
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDF_WORKER_URL;
  return window.pdfjsLib;
}

function loadPdfJsScript() {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${PDF_SCRIPT_URL}"]`);
    if (existing) {
      existing.addEventListener("load", resolve);
      existing.addEventListener("error", () =>
        reject(new Error("PDF parser failed to load.")),
      );
      return;
    }
    const script = document.createElement("script");
    script.src = PDF_SCRIPT_URL;
    script.addEventListener("load", resolve);
    script.addEventListener("error", () =>
      reject(
        new Error(
          "PDF parser did not load. Check your internet connection and refresh the page.",
        ),
      ),
    );
    document.head.appendChild(script);
  });
}

// ─── Delete resume (visual clear only — cache is preserved) ──────────────────

/**
 * Clears the visible resume UI state without deleting any Groq/ML cache.
 *
 * Preserved in localStorage:
 *   - APPLYSMART_STRUCTURED_RESUME_* (Groq structured data)
 *   - APPLYSMART_RESUME_HASH         (for cache matching on re-upload)
 *   - APPLYSMART_SUGGESTED_JOBS      (job suggestions)
 *   - APPLYSMART_RESUME_TEXT         (for re-hashing)
 *
 * If the same resume is uploaded again, the cache is reused immediately.
 */
function handleDeleteResume() {
  // Clear only temporary UI-state keys — keep all Groq/ML cache
  clearVisibleResumeState();

  // Clear canonical resume analysis
  clearCanonicalResume();

  // Mark resume as visually hidden so it stays hidden after page refresh
  try { localStorage.setItem("APPLYSMART_RESUME_VIEW_HIDDEN", "true"); } catch (_) {}

  // Reset file input so the same file can be re-selected
  const input = document.getElementById("resumeUploadInput");
  if (input) input.value = "";

  // Hide all analysis sections (same as initial state)
  const sectionIds = [
    "profileSection",
    "resumeHealthSection",
    "experienceSection",
    "careerHighlightsSection",
    "educationSection",
    "certificationsSection",
    "projectsSection",
    "skillsSection",
    "strengthsSection",
    "gapsSection",
    "upskillSection",
    "smartCareerMatchingSection",
    "suggestedRolesSection",
    "suggestedJobsSection",
    "resumeImprovementsSection",
    "resumeFeedbackSection",
    "careerRoadmapSection",
    "targetRoleAnalysisSection",
    "deleteResumeBtnWrapper",
  ];
  sectionIds.forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.classList.add("hidden");
      el.classList.remove("opacity-100", "translate-y-0");
      el.classList.add("opacity-0", "translate-y-2");
    }
  });

  // Hide experience pagination
  const paginationContainer = document.getElementById("experiencePaginationContainer");
  if (paginationContainer) paginationContainer.classList.add("hidden");

  // Hide the fit result box
  const fitBox = document.getElementById("targetRoleFitBox");
  if (fitBox) fitBox.classList.add("hidden");

}

// ─── Preview rendering ────────────────────────────────────────────────────────

function renderResumePreview(resumeData) {
  void resumeData;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function setStatus(message) {
  const el = document.getElementById("resumeUploadStatus");
  if (!el) return;
  const text = String(message || "").trim();
  if (!text) {
    el.textContent = "";
    el.classList.add("hidden");
    return;
  }
  el.textContent = text;
  el.classList.remove("hidden");
}

function showLoadingText() {
  const el = document.getElementById("resumeAnalysisLoadingText");
  if (el) el.classList.remove("hidden");
}

function hideLoadingText() {
  const el = document.getElementById("resumeAnalysisLoadingText");
  if (el) el.classList.add("hidden");
}
