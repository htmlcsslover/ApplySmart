const generatedJobsStorageKey = "APPLYSMART_GENERATED_JOBS";

export function saveGeneratedJobs({ resumeSignature, jobs }) {
  const payload = {
    resumeSignature,
    jobs,
    savedAt: new Date().toISOString(),
  };

  localStorage.setItem(generatedJobsStorageKey, JSON.stringify(payload));

  return payload;
}

export function getGeneratedJobs() {
  const savedValue = localStorage.getItem(generatedJobsStorageKey);

  if (!savedValue) return null;

  try {
    const parsedValue = JSON.parse(savedValue);

    if (Array.isArray(parsedValue)) {
      return {
        resumeSignature: "",
        jobs: parsedValue,
        savedAt: "",
      };
    }

    return parsedValue;
  } catch (error) {
    return null;
  }
}

export function clearGeneratedJobs() {
  localStorage.removeItem(generatedJobsStorageKey);
}

export function hasJobsForResume(resumeSignature) {
  const savedJobs = getGeneratedJobs();

  return Boolean(
    savedJobs?.resumeSignature === resumeSignature && savedJobs.jobs?.length,
  );
}
