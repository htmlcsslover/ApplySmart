import { parseResumeText } from "./resumeParser.js";
import { saveResumeData } from "./resumeStorage.js";
import { analyzeAndStoreResume } from "./resumeAnalyzer.js";

const pdfWorkerUrl =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
const pdfScriptUrl =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";

export function initResumeUpload() {
  const resumeUploadInput = document.getElementById("resumeUploadInput");

  if (!resumeUploadInput) return;

  resumeUploadInput.addEventListener("change", handleResumeFileUpload);
}

export async function handleResumeFileUpload(event) {
  const file = event.target.files?.[0];
  if (!file) return null;

  try {
    renderResumeStatus(`Reading ${file.name}...`);

    const rawText = await readResumeFile(file);
    const resumeData = parseResumeText(rawText);

    if (!resumeData.cleanText) {
      throw new Error("No readable resume text was found in this file.");
    }

    saveResumeData(resumeData);
    analyzeAndStoreResume(resumeData.cleanText, resumeData);
    renderResumePreview(resumeData);

    return resumeData;
  } catch (error) {
    renderResumeError(error.message);
    return null;
  }
}

async function readResumeFile(file) {
  const extension = file.name.split(".").pop().toLowerCase();

  if (extension === "txt" || file.type === "text/plain") {
    return readTextFileWithFileReader(file);
  }

  if (extension === "pdf" || file.type === "application/pdf") {
    return readPdfFile(file);
  }

  if (extension === "doc" || extension === "docx") {
    return parseDocPlaceholder();
  }

  throw new Error("Unsupported resume file type. Please upload a .txt or .pdf resume.");
}

function readTextFileWithFileReader(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.addEventListener("load", () => {
      resolve(String(reader.result || ""));
    });

    reader.addEventListener("error", () => {
      reject(new Error("Could not read the resume file. Please try again."));
    });

    reader.readAsText(file);
  });
}

function readPdfFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.addEventListener("load", async () => {
      try {
        const pdfText = await extractPdfText(reader.result);
        resolve(pdfText);
      } catch (error) {
        reject(error);
      }
    });

    reader.addEventListener("error", () => {
      reject(new Error("Could not read the PDF file. Please try again."));
    });

    reader.readAsArrayBuffer(file);
  });
}

async function extractPdfText(arrayBuffer) {
  const pdfjsLib = await getPdfJs();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const pageTexts = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    renderResumeStatus(`Scanning PDF page ${pageNumber} of ${pdf.numPages}...`);

    const page = await pdf.getPage(pageNumber);
    const textContent = await page.getTextContent();
    const pageText = textContent.items
      .map((item) => item.str)
      .join(" ")
      .trim();

    pageTexts.push(pageText);
  }

  const extractedText = pageTexts.join("\n\n").trim();

  if (!extractedText) {
    throw new Error(
      "This PDF did not contain readable text. Try exporting it as text or uploading a text-based PDF.",
    );
  }

  return extractedText;
}

async function getPdfJs() {
  if (!window.pdfjsLib) {
    await loadPdfJsScript();
  }

  window.pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

  return window.pdfjsLib;
}

function loadPdfJsScript() {
  return new Promise((resolve, reject) => {
    const existingScript = document.querySelector(`script[src="${pdfScriptUrl}"]`);

    if (existingScript) {
      existingScript.addEventListener("load", () => resolve());
      existingScript.addEventListener("error", () => {
        reject(new Error("PDF parser failed to load."));
      });
      return;
    }

    const script = document.createElement("script");
    script.src = pdfScriptUrl;
    script.addEventListener("load", () => resolve());
    script.addEventListener("error", () => {
      reject(
        new Error(
          "PDF parser did not load. Check your internet connection and refresh the page.",
        ),
      );
    });

    document.head.appendChild(script);
  });
}

function parseDocPlaceholder() {
  // Future option: add Mammoth.js here for browser-side DOCX text extraction.
  throw new Error(
    "DOC/DOCX parsing is prepared for later. Please upload a .txt or .pdf resume for now.",
  );
}

function renderResumePreview(resumeData) {
  const previewText = document.getElementById("resumePreviewText");
  const parsedSkillsList = document.getElementById("parsedSkillsList");
  const resumeTextInput = document.getElementById("resumeTextInput");
  const resumeStatusBox = document.getElementById("resumeStatusBox");
  const experienceSummaryBox = document.getElementById("experienceSummaryBox");

  if (previewText) {
    previewText.innerHTML = buildResumePreviewHtml(resumeData);
    previewText.classList.remove("hidden");
  }

  if (resumeTextInput) {
    resumeTextInput.value = resumeData.cleanText;
  }

  if (experienceSummaryBox) {
    experienceSummaryBox.innerHTML = renderExperienceList(resumeData.experiences);
  }

  if (parsedSkillsList) {
    parsedSkillsList.innerHTML = resumeData.skills.length
      ? resumeData.skills
          .map(
            (skill) =>
              `<span class="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-800 dark:bg-blue-900/60 dark:text-blue-100">${escapeHtml(skill)}</span>`,
          )
          .join("")
      : "No skills detected yet. Try uploading a more detailed resume.";
  }

  if (resumeStatusBox) {
    resumeStatusBox.textContent = `Resume uploaded. Detected ${resumeData.skills.length} skill${resumeData.skills.length === 1 ? "" : "s"}.`;
  }
}

function renderExperienceList(experiences = []) {
  if (!experiences.length) {
    return "No experience lines detected yet. Add recent roles, projects, internships, or measurable work bullets.";
  }

  return `
    <ul class="list-disc space-y-2 pl-5">
      ${experiences.map((experience) => `<li>${escapeHtml(experience)}</li>`).join("")}
    </ul>
  `;
}

function renderResumeStatus(message) {
  const resumeStatusBox = document.getElementById("resumeStatusBox");

  if (resumeStatusBox) {
    resumeStatusBox.textContent = message;
  }
}

function renderResumeError(message) {
  const previewText = document.getElementById("resumePreviewText");
  const resumeStatusBox = document.getElementById("resumeStatusBox");

  if (previewText) {
    previewText.textContent = message;
    previewText.classList.remove("hidden");
  }

  if (resumeStatusBox) {
    resumeStatusBox.textContent = message;
  }
}

function buildResumePreviewHtml(resumeData) {
  const experiences = resumeData.experiences?.length
    ? resumeData.experiences
    : ["No experience lines detected yet. Add recent roles, projects, internships, or measurable work bullets."];
  const profile =
    resumeData.profile ||
    "No profile summary detected yet. Add a short summary near the top of your resume.";

  return `
    <div class="grid gap-4 md:grid-cols-[0.95fr_1.05fr]">
      <section class="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
        <div class="font-manrope text-sm font-bold text-slate-950 dark:text-white">Profile</div>
        <p class="mt-2 text-sm leading-6 text-slate-700 dark:text-slate-300">${escapeHtml(profile)}</p>
      </section>

      <section class="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
        <div class="font-manrope text-sm font-bold text-slate-950 dark:text-white">Past and Current Experience</div>
        <ul class="mt-2 list-disc space-y-2 pl-5 text-sm leading-6 text-slate-700 dark:text-slate-300">
          ${experiences.map((experience) => `<li>${escapeHtml(experience)}</li>`).join("")}
        </ul>
      </section>
    </div>
  `;
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
