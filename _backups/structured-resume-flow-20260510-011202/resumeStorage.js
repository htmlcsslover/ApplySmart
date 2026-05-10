const resumeDataStorageKey = "APPLYSMART_RESUME_DATA";
const resumeAnalysisStorageKey = "APPLYSMART_RESUME_ANALYSIS";

export function saveResumeData(resumeData) {
  localStorage.setItem(resumeDataStorageKey, JSON.stringify(resumeData));
}

export function getResumeData() {
  const savedValue = localStorage.getItem(resumeDataStorageKey);

  if (!savedValue) return null;

  try {
    return JSON.parse(savedValue);
  } catch (error) {
    return null;
  }
}

export function clearResumeData() {
  localStorage.removeItem(resumeDataStorageKey);
}

export function saveResumeAnalysis(data) {
  localStorage.setItem(resumeAnalysisStorageKey, JSON.stringify(data));
}

export function getResumeAnalysis() {
  const savedValue = localStorage.getItem(resumeAnalysisStorageKey);

  if (!savedValue) return null;

  try {
    return JSON.parse(savedValue);
  } catch (error) {
    return null;
  }
}

export function clearResumeAnalysis() {
  localStorage.removeItem(resumeAnalysisStorageKey);
}
