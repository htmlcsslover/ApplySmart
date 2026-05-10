const resumeStorageKey = "APPLYSMART_RESUME_DATA";

export function saveResumeData(resumeData) {
  localStorage.setItem(resumeStorageKey, JSON.stringify(resumeData));
}

export function getResumeData() {
  const savedValue = localStorage.getItem(resumeStorageKey);

  if (!savedValue) return null;

  try {
    return JSON.parse(savedValue);
  } catch (error) {
    return null;
  }
}

export function clearResumeData() {
  localStorage.removeItem(resumeStorageKey);
}
