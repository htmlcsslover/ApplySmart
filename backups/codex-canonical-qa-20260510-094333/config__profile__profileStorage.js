/**
 * profileStorage.js
 *
 * Manages profile data storage in localStorage.
 * Handles saving and retrieving profile snapshots, career roadmaps, and training recommendations.
 */

import { getSuggestedJobs } from "../jobs/jobStorage.js";

const PROFILE_STORAGE_KEY = "APPLYSMART_PROFILE_SNAPSHOT";
const USER_PROFILE_KEY = "APPLYSMART_USER_PROFILE";
const CAREER_ROADMAP_KEY = "APPLYSMART_CAREER_ROADMAP";
const TRAINING_RECOMMENDATIONS_KEY = "APPLYSMART_TRAINING_RECOMMENDATIONS";

/**
 * Saves a profile snapshot to localStorage.
 * @param {object} profileData - The profile data to save
 */
export function saveProfileSnapshot(profileData) {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profileData));
    localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(profileData));
    return true;
  } catch (error) {
    console.error("Failed to save profile snapshot:", error);
    return false;
  }
}

export function saveUserProfile(profileData) {
  try {
    localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(profileData));
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profileData));
    return true;
  } catch (error) {
    console.error("Failed to save user profile:", error);
    return false;
  }
}

/**
 * Retrieves a profile snapshot from localStorage.
 * @returns {object|null} The profile data or null if not found
 */
export function getProfileSnapshot() {
  try {
    const data = localStorage.getItem(USER_PROFILE_KEY) || localStorage.getItem(PROFILE_STORAGE_KEY);
    return data ? JSON.parse(data) : null;
  } catch (error) {
    console.error("Failed to retrieve profile snapshot:", error);
    return null;
  }
}

export function getUserProfile() {
  return getProfileSnapshot();
}

/**
 * Clears the profile snapshot from localStorage.
 */
export function clearProfileSnapshot() {
  try {
    localStorage.removeItem(PROFILE_STORAGE_KEY);
    localStorage.removeItem(USER_PROFILE_KEY);
    return true;
  } catch (error) {
    console.error("Failed to clear profile snapshot:", error);
    return false;
  }
}

/**
 * Removes the user profile from localStorage.
 * Alias for clearProfileSnapshot for semantic clarity.
 */
export function removeUserProfile() {
  return clearProfileSnapshot();
}

/**
 * Saves a career roadmap to localStorage.
 * @param {object} roadmap - The career roadmap data to save
 */
export function saveCareerRoadmap(roadmap) {
  try {
    localStorage.setItem(CAREER_ROADMAP_KEY, JSON.stringify(roadmap));
    return true;
  } catch (error) {
    console.error("Failed to save career roadmap:", error);
    return false;
  }
}

/**
 * Retrieves a career roadmap from localStorage.
 * @returns {object|null} The career roadmap data or null if not found
 */
export function getCareerRoadmap() {
  try {
    const data = localStorage.getItem(CAREER_ROADMAP_KEY);
    return data ? JSON.parse(data) : null;
  } catch (error) {
    console.error("Failed to retrieve career roadmap:", error);
    return null;
  }
}

/**
 * Clears the career roadmap from localStorage.
 */
export function clearCareerRoadmap() {
  try {
    localStorage.removeItem(CAREER_ROADMAP_KEY);
    return true;
  } catch (error) {
    console.error("Failed to clear career roadmap:", error);
    return false;
  }
}

/**
 * Saves training recommendations to localStorage.
 * @param {object} recommendations - The training recommendations to save
 */
export function saveTrainingRecommendations(recommendations) {
  try {
    localStorage.setItem(TRAINING_RECOMMENDATIONS_KEY, JSON.stringify(recommendations));
    return true;
  } catch (error) {
    console.error("Failed to save training recommendations:", error);
    return false;
  }
}

/**
 * Retrieves training recommendations from localStorage.
 * @returns {object|null} The training recommendations or null if not found
 */
export function getTrainingRecommendations() {
  try {
    const data = localStorage.getItem(TRAINING_RECOMMENDATIONS_KEY);
    return data ? JSON.parse(data) : null;
  } catch (error) {
    console.error("Failed to retrieve training recommendations:", error);
    return null;
  }
}

/**
 * Clears training recommendations from localStorage.
 */
export function clearTrainingRecommendations() {
  try {
    localStorage.removeItem(TRAINING_RECOMMENDATIONS_KEY);
    return true;
  } catch (error) {
    console.error("Failed to clear training recommendations:", error);
    return false;
  }
}

/**
 * Clears all profile-related data from localStorage.
 */
export function clearAllProfileData() {
  clearProfileSnapshot();
  clearCareerRoadmap();
  clearTrainingRecommendations();
  return true;
}

/**
 * Checks if profile data exists in localStorage.
 * @returns {boolean} True if profile data exists
 */
export function hasProfileData() {
  return getProfileSnapshot() !== null;
}

/**
 * Creates a profile snapshot from structured resume data.
 * @param {object} structuredResume - The structured resume data
 * @returns {object} The profile snapshot
 */
export function createProfileSnapshot(structuredResume) {
  if (!structuredResume) return null;
  const suggestedJobs = getSuggestedJobs()?.jobs || [];

  return {
    profile: structuredResume.profile || {},
    experience: structuredResume.experience || [],
    education: structuredResume.education || [],
    certifications: structuredResume.certifications || structuredResume.education?.certifications || [],
    projects: structuredResume.projects || [],
    careerHighlights: structuredResume.careerHighlights || [],
    skills: structuredResume.skills || {},
    keywords: structuredResume.keywords || {},
    careerSignals: structuredResume.careerSignals || {},
    suggestions: {
      ...(structuredResume.suggestions || {}),
      suggestedJobs,
      suggestedJobsBasedOnSkills: suggestedJobs,
    },
    structuredResume,
    savedAt: new Date().toISOString(),
  };
}
