/**
 * outcomeTracking.js — Outcome Tracking System for Resume Intelligence
 *
 * Tracks job application outcomes for ML model training and feedback.
 * Links outcomes to resume hashes, predictions, and job descriptions.
 *
 * ARCHITECTURE RULE:
 * - Track outcomes: applied, rejected, shortlisted, interviewed, offered
 * - Link outcomes to resume hash and predictions
 * - Store in localStorage for persistence
 * - Provide APIs for querying and updating outcomes
 * - Integrate with ML training pipeline for supervised learning
 */

import { createResumeHash, getActiveResumeHash } from "../resume/resumeStorage.js";

const OUTCOMES_KEY = "APPLYSMART_OUTCOMES";
const OUTCOME_VERSION_KEY = "APPLYSMART_OUTCOME_VERSION";

// ─── Outcome Types ───────────────────────────────────────────────────────────────

const OUTCOME_TYPES = {
  APPLIED: "applied",
  REJECTED: "rejected",
  SHORTLISTED: "shortlisted",
  INTERVIEWED: "interviewed",
  OFFERED: "offered",
  WITHDRAWN: "withdrawn",
  NO_RESPONSE: "no_response",
};

// ─── Outcome Recording ─────────────────────────────────────────────────────────

/**
 * Records a job application outcome.
 * @param {object} outcomeData - Outcome data
 * @returns {object} Recorded outcome
 */
export function recordOutcome(outcomeData) {
  const {
    resumeHash,
    jobTitle,
    company,
    jobDescription,
    outcome,
    outcomeDate,
    predictions,
    notes,
  } = outcomeData;

  if (!outcome || !OUTCOME_TYPES[outcome.toUpperCase()]) {
    throw new Error(`Invalid outcome type: ${outcome}`);
  }

  const outcomeId = generateOutcomeId();
  const timestamp = new Date().toISOString();

  const outcomeRecord = {
    id: outcomeId,
    resumeHash: resumeHash || getActiveResumeHash(),
    jobTitle,
    company,
    jobDescription,
    outcome: outcome.toLowerCase(),
    outcomeDate: outcomeDate || timestamp,
    recordedAt: timestamp,
    predictions: predictions || null,
    notes: notes || "",
    metadata: {
      modelVersion: outcomeData.modelVersion || null,
      promptVersion: outcomeData.promptVersion || null,
    },
  };

  const outcomes = getAllOutcomes();
  outcomes[outcomeId] = outcomeRecord;

  try {
    localStorage.setItem(OUTCOMES_KEY, JSON.stringify(outcomes));
    return outcomeRecord;
  } catch (error) {
    console.error("Failed to save outcome:", error);
    throw error;
  }
}

/**
 * Updates an existing outcome record.
 * @param {string} outcomeId - Outcome ID
 * @param {object} updates - Fields to update
 * @returns {object|null} Updated outcome
 */
export function updateOutcome(outcomeId, updates) {
  const outcomes = getAllOutcomes();
  const outcome = outcomes[outcomeId];

  if (!outcome) {
    throw new Error(`Outcome not found: ${outcomeId}`);
  }

  // Validate outcome type if being updated
  if (updates.outcome && !OUTCOME_TYPES[updates.outcome.toUpperCase()]) {
    throw new Error(`Invalid outcome type: ${updates.outcome}`);
  }

  const updatedOutcome = {
    ...outcome,
    ...updates,
    id: outcomeId, // Preserve ID
    recordedAt: outcome.recordedAt, // Preserve original recorded timestamp
    updatedAt: new Date().toISOString(),
  };

  outcomes[outcomeId] = updatedOutcome;

  try {
    localStorage.setItem(OUTCOMES_KEY, JSON.stringify(outcomes));
    return updatedOutcome;
  } catch (error) {
    console.error("Failed to update outcome:", error);
    throw error;
  }
}

/**
 * Deletes an outcome record.
 * @param {string} outcomeId - Outcome ID
 * @returns {boolean} Success status
 */
export function deleteOutcome(outcomeId) {
  const outcomes = getAllOutcomes();
  
  if (!outcomes[outcomeId]) {
    return false;
  }

  delete outcomes[outcomeId];

  try {
    localStorage.setItem(OUTCOMES_KEY, JSON.stringify(outcomes));
    return true;
  } catch (error) {
    console.error("Failed to delete outcome:", error);
    return false;
  }
}

// ─── Outcome Querying ───────────────────────────────────────────────────────────

/**
 * Gets all outcome records.
 * @returns {object} All outcomes
 */
export function getAllOutcomes() {
  try {
    const raw = localStorage.getItem(OUTCOMES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (_) {
    return {};
  }
}

/**
 * Gets outcome by ID.
 * @param {string} outcomeId - Outcome ID
 * @returns {object|null} Outcome record
 */
export function getOutcome(outcomeId) {
  const outcomes = getAllOutcomes();
  return outcomes[outcomeId] || null;
}

/**
 * Gets outcomes by resume hash.
 * @param {string} resumeHash - Resume hash
 * @returns {object[]} Array of outcomes
 */
export function getOutcomesByResume(resumeHash) {
  const outcomes = getAllOutcomes();
  return Object.values(outcomes).filter(o => o.resumeHash === resumeHash);
}

/**
 * Gets outcomes by type.
 * @param {string} outcomeType - Outcome type
 * @returns {object[]} Array of outcomes
 */
export function getOutcomesByType(outcomeType) {
  const outcomes = getAllOutcomes();
  const normalizedType = outcomeType.toLowerCase();
  return Object.values(outcomes).filter(o => o.outcome === normalizedType);
}

/**
 * Gets outcomes by company.
 * @param {string} company - Company name
 * @returns {object[]} Array of outcomes
 */
export function getOutcomesByCompany(company) {
  const outcomes = getAllOutcomes();
  return Object.values(outcomes).filter(o => 
    o.company && o.company.toLowerCase().includes(company.toLowerCase())
  );
}

/**
 * Gets outcomes within a date range.
 * @param {string} startDate - Start date (ISO string)
 * @param {string} endDate - End date (ISO string)
 * @returns {object[]} Array of outcomes
 */
export function getOutcomesByDateRange(startDate, endDate) {
  const outcomes = getAllOutcomes();
  const start = new Date(startDate).getTime();
  const end = new Date(endDate).getTime();

  return Object.values(outcomes).filter(o => {
    const outcomeDate = new Date(o.outcomeDate).getTime();
    return outcomeDate >= start && outcomeDate <= end;
  });
}

/**
 * Gets outcomes with predictions for ML training.
 * @param {string} resumeHash - Optional resume hash filter
 * @returns {object[]} Array of outcomes with predictions
 */
export function getOutcomesWithPredictions(resumeHash = null) {
  const outcomes = getAllOutcomes();
  const filtered = resumeHash 
    ? Object.values(outcomes).filter(o => o.resumeHash === resumeHash)
    : Object.values(outcomes);

  return filtered.filter(o => o.predictions && Object.keys(o.predictions).length > 0);
}

// ─── Outcome Statistics ───────────────────────────────────────────────────────────

/**
 * Computes outcome statistics.
 * @param {object} options - Filter options
 * @returns {object} Statistics
 */
export function computeOutcomeStatistics(options = {}) {
  const outcomes = getAllOutcomes();
  let filtered = Object.values(outcomes);

  // Apply filters
  if (options.resumeHash) {
    filtered = filtered.filter(o => o.resumeHash === options.resumeHash);
  }
  if (options.company) {
    filtered = filtered.filter(o => 
      o.company && o.company.toLowerCase().includes(options.company.toLowerCase())
    );
  }
  if (options.startDate && options.endDate) {
    const start = new Date(options.startDate).getTime();
    const end = new Date(options.endDate).getTime();
    filtered = filtered.filter(o => {
      const outcomeDate = new Date(o.outcomeDate).getTime();
      return outcomeDate >= start && outcomeDate <= end;
    });
  }

  // Compute statistics
  const stats = {
    total: filtered.length,
    byType: {},
    conversionRates: {},
    timeToOutcome: {},
  };

  // Count by type
  for (const type of Object.values(OUTCOME_TYPES)) {
    stats.byType[type] = filtered.filter(o => o.outcome === type).length;
  }

  // Compute conversion rates
  const appliedCount = stats.byType[OUTCOME_TYPES.APPLIED] || 0;
  if (appliedCount > 0) {
    stats.conversionRates.applied_to_shortlisted = 
      ((stats.byType[OUTCOME_TYPES.SHORTLISTED] || 0) / appliedCount) * 100;
    stats.conversionRates.applied_to_interviewed = 
      ((stats.byType[OUTCOME_TYPES.INTERVIEWED] || 0) / appliedCount) * 100;
    stats.conversionRates.applied_to_offered = 
      ((stats.byType[OUTCOME_TYPES.OFFERED] || 0) / appliedCount) * 100;
  }

  const shortlistedCount = stats.byType[OUTCOME_TYPES.SHORTLISTED] || 0;
  if (shortlistedCount > 0) {
    stats.conversionRates.shortlisted_to_interviewed = 
      ((stats.byType[OUTCOME_TYPES.INTERVIEWED] || 0) / shortlistedCount) * 100;
    stats.conversionRates.shortlisted_to_offered = 
      ((stats.byType[OUTCOME_TYPES.OFFERED] || 0) / shortlistedCount) * 100;
  }

  const interviewedCount = stats.byType[OUTCOME_TYPES.INTERVIEWED] || 0;
  if (interviewedCount > 0) {
    stats.comversionRates.interviewed_to_offered = 
      ((stats.byType[OUTCOME_TYPES.OFFERED] || 0) / interviewedCount) * 100;
  }

  return stats;
}

/**
 * Computes prediction accuracy by comparing predictions to actual outcomes.
 * @param {string} targetColumn - Target prediction column
 * @param {number} threshold - Threshold for binary classification
 * @returns {object} Accuracy metrics
 */
export function computePredictionAccuracy(targetColumn = "interview_probability", threshold = 50) {
  const outcomesWithPredictions = getOutcomesWithPredictions();
  
  if (outcomesWithPredictions.length === 0) {
    return {
      total_samples: 0,
      accuracy: 0,
      precision: 0,
      recall: 0,
      f1: 0,
    };
  }

  let correct = 0;
  let truePositives = 0;
  let falsePositives = 0;
  let falseNegatives = 0;

  for (const outcome of outcomesWithPredictions) {
    const predictedScore = outcome.predictions[targetColumn] || 0;
    const predictedPositive = predictedScore >= threshold;
    
    // Define positive outcome as shortlisted, interviewed, or offered
    const actualPositive = [
      OUTCOME_TYPES.SHORTLISTED,
      OUTCOME_TYPES.INTERVIEWED,
      OUTCOME_TYPES.OFFERED,
    ].includes(outcome.outcome);

    if (predictedPositive === actualPositive) {
      correct++;
    }
    
    if (predictedPositive && actualPositive) {
      truePositives++;
    } else if (predictedPositive && !actualPositive) {
      falsePositives++;
    } else if (!predictedPositive && actualPositive) {
      falseNegatives++;
    }
  }

  const n = outcomesWithPredictions.length;
  const accuracy = correct / n;
  const precision = truePositives + falsePositives > 0 ? truePositives / (truePositives + falsePositives) : 0;
  const recall = truePositives + falseNegatives > 0 ? truePositives / (truePositives + falseNegatives) : 0;
  const f1 = precision + recall > 0 ? 2 * (precision * recall) / (precision + recall) : 0;

  return {
    total_samples: n,
    accuracy: parseFloat(accuracy.toFixed(4)),
    precision: parseFloat(precision.toFixed(4)),
    recall: parseFloat(recall.toFixed(4)),
    f1: parseFloat(f1.toFixed(4)),
    true_positives: truePositives,
    false_positives: falsePositives,
    false_negatives: falseNegatives,
    threshold,
  };
}

// ─── ML Dataset Integration ───────────────────────────────────────────────────────

/**
 * Builds training dataset from outcomes for supervised learning.
 * @param {string} targetColumn - Target prediction column
 * @param {number} threshold - Threshold for binary labels
 * @returns {object} Training dataset
 */
export function buildTrainingDatasetFromOutcomes(targetColumn = "interview_probability", threshold = 50) {
  const outcomesWithPredictions = getOutcomesWithPredictions();
  
  if (outcomesWithPredictions.length === 0) {
    return {
      X: [],
      y: [],
      metadata: {
        total_samples: 0,
        target_column: targetColumn,
        threshold: threshold,
      },
    };
  }

  const X = [];
  const y = [];

  for (const outcome of outcomesWithPredictions) {
    if (!outcome.predictions || !outcome.predictions.features) {
      continue;
    }

    // Feature vector
    const featureVector = Object.values(outcome.predictions.features);
    X.push(featureVector);

    // Label (binary: 1 for positive outcomes, 0 for negative)
    const actualPositive = [
      OUTCOME_TYPES.SHORTLISTED,
      OUTCOME_TYPES.INTERVIEWED,
      OUTCOME_TYPES.OFFERED,
    ].includes(outcome.outcome);
    y.push(actualPositive ? 1 : 0);
  }

  return {
    X,
    y,
    metadata: {
      total_samples: X.length,
      target_column: targetColumn,
      threshold: threshold,
      outcome_types: Object.values(OUTCOME_TYPES),
    },
  };
}

// ─── Utility Functions ───────────────────────────────────────────────────────────

/**
 * Generates a unique outcome ID.
 * @returns {string}
 */
function generateOutcomeId() {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `outcome_${timestamp}_${random}`;
}

/**
 * Gets outcome version.
 * @returns {string|null}
 */
export function getOutcomeVersion() {
  return localStorage.getItem(OUTCOME_VERSION_KEY);
}

/**
 * Sets outcome version.
 * @param {string} version
 */
export function setOutcomeVersion(version) {
  try {
    localStorage.setItem(OUTCOME_VERSION_KEY, String(version));
  } catch (_) {}
}

/**
 * Clears all outcome data.
 */
export function clearAllOutcomes() {
  localStorage.removeItem(OUTCOMES_KEY);
  localStorage.removeItem(OUTCOME_VERSION_KEY);
}

/**
 * Exports outcomes as JSON.
 * @returns {string}
 */
export function exportOutcomesAsJson() {
  const outcomes = getAllOutcomes();
  return JSON.stringify(outcomes, null, 2);
}

/**
 * Imports outcomes from JSON.
 * @param {string} jsonString - JSON string
 * @returns {number} Number of imported outcomes
 */
export function importOutcomesFromJson(jsonString) {
  try {
    const imported = JSON.parse(jsonString);
    const outcomes = getAllOutcomes();
    
    let count = 0;
    for (const [id, outcome] of Object.entries(imported)) {
      if (!outcomes[id]) {
        outcomes[id] = outcome;
        count++;
      }
    }
    
    localStorage.setItem(OUTCOMES_KEY, JSON.stringify(outcomes));
    return count;
  } catch (error) {
    console.error("Failed to import outcomes:", error);
    throw error;
  }
}
