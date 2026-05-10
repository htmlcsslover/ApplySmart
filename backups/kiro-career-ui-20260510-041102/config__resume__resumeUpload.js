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
 *   resumeStatusBox     — status/feedback messages
 *   deleteResumeBtn     — clears all resume data and resets UI
 */

import { parseResumeText } from "./resumeParser.js";
import {
  clearVisibleResumeState,
  createResumeHash,
  saveResumeData,
  saveResumeText,
  saveStructuredResume,
} from "./resumeStorage.js";
import { analyzeAndStoreResume } from "./resumeAnalyzer.js";
import { analyzeResumeWithGroqOnce, generateJobSuggestions } from "../ai/aiService.js";
import { getCurrentStructuredResume } from "./resumeStorage.js";

const PDF_WORKER_URL =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
const PDF_SCRIPT_URL =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";

// ─── Init ─────────────────────────────────────────────────────────────────────

export function initResumeUpload() {
  const input = document.getElementById("resumeUploadInput");
  const dropZone = document.getElementById("resumeDropZone");
  const deleteBtn = document.getElementById("deleteResumeBtn");

  if (input) {
    input.addEventListener("change", handleFileInputChange);
  }

  if (dropZone) {
    dropZone.addEventListener("dragover", handleDragOver);
    dropZone.addEventListener("dragleave", handleDragLeave);
    dropZone.addEventListener("drop", handleDrop);
    // Make the whole drop zone clickable
    dropZone.addEventListener("click", (e) => {
      // Only trigger if clicking on the drop zone, not directly on the input
      if (e.target !== input) {
        input?.click();
      }
    });
  }

  if (deleteBtn) {
    deleteBtn.addEventListener("click", handleDeleteResume);
  }
}

// ─── Drag-and-drop handlers ───────────────────────────────────────────────────

function handleDragOver(e) {
  e.preventDefault();
  e.stopPropagation();
  const dropZone = document.getElementById("resumeDropZone");
  if (dropZone) {
    dropZone.classList.add(
      "border-blue-500",
      "bg-blue-50",
      "dark:bg-blue-950/20",
    );
    dropZone.classList.remove("border-slate-300", "dark:border-slate-700");
  }
}

function handleDragLeave(e) {
  e.preventDefault();
  e.stopPropagation();
  resetDropZoneStyle();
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
  processFile(file);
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
    setStatus(`Reading ${file.name}…`);

    const rawText = await readResumeFile(file);
    const resumeData = parseResumeText(rawText);

    if (!resumeData.cleanText) {
      throw new Error("No readable resume text was found in this file.");
    }

    // Save basic parsed data
    saveResumeData(resumeData);
    const localAnalysis = analyzeAndStoreResume(resumeData.cleanText, resumeData);

    // ── Groq structured analysis ──────────────────────────────────────────────
    let structuredResume = null;
    let groqSource = "local";

    try {
      setStatus("Analysing resume…");
      const groqResult = await analyzeResumeWithGroqOnce(resumeData.cleanText);
      structuredResume = groqResult.data;
      groqSource = groqResult.source;

      if (groqSource === "cache") {
        setStatus("Loaded saved resume analysis.");
      } else {
        setStatus("Resume analysed and saved.");
      }
    } catch (groqError) {
      // Groq unavailable: build and cache a local structured resume so the UI
      // can still render the uploaded resume sections.
      structuredResume = buildLocalStructuredResume(resumeData, localAnalysis);
      saveResumeText(resumeData.cleanText);
      saveStructuredResume(createResumeHash(resumeData.cleanText), structuredResume);
      groqSource = "local";
      setStatus("Using local matching because Groq is unavailable.");
    }

    // ── Job suggestions ───────────────────────────────────────────────────────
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

    // ── Fire event for mlUi.js to render all sections ─────────────────────────
    const finalStructuredResume = structuredResume || getCurrentStructuredResume();
    if (finalStructuredResume) {
      window.dispatchEvent(
        new CustomEvent("resumeStructuredDataReady", {
          detail: { structuredResume: finalStructuredResume, source: groqSource },
        }),
      );
    }

    renderResumePreview(resumeData);
  } catch (error) {
    setStatus(error.message);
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
  return {
    profile: {
      fullName: extractLikelyName(resumeData),
      professionalHeadline: "",
      summary: resumeData.profile || analysis?.summary || "",
      yearsOfExperience: "",
      seniorityLevel: "",
      contactInformation: {},
    },
    experience: (resumeData.experiences || []).map((item) => ({
      company: item.company || "",
      jobTitle: "",
      employmentDates: item.dates || "",
      description: item.description || "",
      responsibilities: [],
      achievements: [],
      technologies: [],
      companyName: item.company || "",
      briefDescription: item.description || "",
      achievementsMetrics: [],
      technologiesUsed: [],
    })),
    education: (resumeData.education || []).map((item) => ({
      institution: item,
      degree: "",
      fieldOfStudy: "",
      graduationDate: "",
    })),
    certifications: (resumeData.certifications || []).map((item) => ({
      name: item,
      issuer: "",
      date: "",
    })),
    projects: (resumeData.projects || []).map((item) => ({
      name: item.slice(0, 80),
      description: item,
      technologies: [],
    })),
    skills: {
      technicalSkills: resumeData.skills || [],
      softSkills: resumeData.softSkills || [],
      tools: [],
      frameworks: [],
      languages: [],
      coreCompetencies: resumeData.skills || [],
      toolsFrameworks: [],
      programmingLanguages: [],
      designSkills: [],
      developmentSkills: [],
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
  const firstLine = String(resumeData?.cleanText || "")
    .split("\n")
    .map((line) => line.trim())
    .find(Boolean);

  if (!firstLine || firstLine.length > 80 || /@|https?:|www\.|\d/.test(firstLine)) {
    return "";
  }

  return firstLine;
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

  // Reset file input so the same file can be re-selected
  const input = document.getElementById("resumeUploadInput");
  if (input) input.value = "";

  // Hide all analysis sections (same as initial state)
  const sectionIds = [
    "profileSection",
    "experienceSection",
    "educationSection",
    "certificationsSection",
    "projectsSection",
    "skillsSection",
    "smartCareerMatchingSection",
    "suggestedRolesSection",
    "suggestedJobsSection",
    "resumeImprovementsSection",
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

  // Brief neutral status — auto-clears after 2 seconds
  setStatus("Resume view cleared.");
  setTimeout(() => {
    const statusBox = document.getElementById("resumeStatusBox");
    if (statusBox && statusBox.textContent === "Resume view cleared.") {
      statusBox.textContent = "Upload your resume to begin.";
    }
  }, 2000);
}

// ─── Preview rendering ────────────────────────────────────────────────────────

function renderResumePreview(resumeData) {
  // The structured Groq sections handle all rendering.
  // We only update the status box here — no raw preview grid needed.
  const statusBox = document.getElementById("resumeStatusBox");
  if (statusBox) {
    const count = resumeData.skills?.length || 0;
    statusBox.textContent = `Resume uploaded. Detected ${count} skill${count === 1 ? "" : "s"}.`;
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function setStatus(message) {
  const statusBox = document.getElementById("resumeStatusBox");
  if (statusBox) statusBox.textContent = message;
}
