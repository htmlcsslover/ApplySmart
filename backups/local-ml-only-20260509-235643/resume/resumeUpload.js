import { parseResumeText } from "./resumeParser.js";
import { saveResumeData } from "./resumeStorage.js";

export function initResumeUpload() {
  const resumeUploadInput = document.getElementById("resumeUploadInput");

  if (!resumeUploadInput) return;

  resumeUploadInput.addEventListener("change", handleResumeFileUpload);
}

export async function handleResumeFileUpload(event) {
  const file = event.target.files?.[0];
  if (!file) return null;

  try {
    const rawText = await readResumeFile(file);
    const resumeData = parseResumeText(rawText);

    saveResumeData(resumeData);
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
    return file.text();
  }

  if (extension === "pdf" || file.type === "application/pdf") {
    return parsePdfPlaceholder(file);
  }

  if (extension === "doc" || extension === "docx") {
    return parseDocxPlaceholder(file);
  }

  throw new Error("Unsupported resume file type. Upload a .txt file for now.");
}

function parsePdfPlaceholder() {
  // Future option: add PDF.js here for browser-side PDF text extraction.
  throw new Error("PDF parsing is prepared for later. Upload a .txt resume for now.");
}

function parseDocxPlaceholder() {
  // Future option: add Mammoth.js here for browser-side DOCX text extraction.
  throw new Error("DOC/DOCX parsing is prepared for later. Upload a .txt resume for now.");
}

function renderResumePreview(resumeData) {
  const previewText = document.getElementById("resumePreviewText");
  const parsedSkillsList = document.getElementById("parsedSkillsList");

  if (previewText) {
    previewText.textContent = resumeData.cleanText.slice(0, 1200);
  }

  if (parsedSkillsList) {
    parsedSkillsList.textContent = resumeData.skills.length
      ? resumeData.skills.join(", ")
      : "No matching skills detected yet.";
  }
}

function renderResumeError(message) {
  const previewText = document.getElementById("resumePreviewText");

  if (previewText) {
    previewText.textContent = message;
  }
}
