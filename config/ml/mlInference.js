/**
 * mlInference.js — ML Inference Engine for Resume Intelligence System
 *
 * Handles ML model inference with version caching and fallback strategies.
 * Integrates with trained models and Groq predictions for comprehensive analysis.
 *
 * ARCHITECTURE RULE:
 * - Use trained ML models when available and valid
 * - Fall back to Groq predictions when models aren't available
 * - Cache inference results by resume hash and model version
 * - Support model version validation and automatic fallback
 * - Never recompute identical predictions
 */

import { generateCandidateFeatureVector, computeMlPredictions, getMlPredictions, saveMlPredictions } from "./featureEngineering.js";
import { predictWithModel, loadModel, getModelVersion } from "./mlTraining.js";
import { getResumeAnalysisCache, getStructuredResumeByHash, createResumeHash } from "../resume/resumeStorage.js";

const INFERENCE_CACHE_KEY = "APPLYSMART_INFERENCE_CACHE";
const INFERENCE_VERSION_KEY = "APPLYSMART_INFERENCE_VERSION";

// ─── Inference Cache Management ───────────────────────────────────────────────────

/**
 * Gets cached inference result for a resume hash and model version.
 * @param {string} resumeHash - Resume hash
 * @param {string} modelVersion - Model version
 * @returns {object|null} Cached inference result
 */
export function getCachedInference(resumeHash, modelVersion) {
  try {
    const cache = JSON.parse(localStorage.getItem(INFERENCE_CACHE_KEY) || "{}");
    const key = `${resumeHash}_${modelVersion}`;
    return cache[key] || null;
  } catch (_) {
    return null;
  }
}

/**
 * Saves inference result to cache.
 * @param {string} resumeHash - Resume hash
 * @param {string} modelVersion - Model version
 * @param {object} inferenceResult - Inference result
 */
export function saveCachedInference(resumeHash, modelVersion, inferenceResult) {
  try {
    const cache = JSON.parse(localStorage.getItem(INFERENCE_CACHE_KEY) || "{}");
    const key = `${resumeHash}_${modelVersion}`;
    cache[key] = {
      ...inferenceResult,
      cachedAt: new Date().toISOString(),
    };
    localStorage.setItem(INFERENCE_CACHE_KEY, JSON.stringify(cache));
  } catch (_) {}
}

/**
 * Clears inference cache for a specific resume or all.
 * @param {string} resumeHash - Resume hash (optional, clears all if not provided)
 */
export function clearInferenceCache(resumeHash = null) {
  if (resumeHash) {
    try {
      const cache = JSON.parse(localStorage.getItem(INFERENCE_CACHE_KEY) || "{}");
      Object.keys(cache).forEach(key => {
        if (key.startsWith(resumeHash)) {
          delete cache[key];
        }
      });
      localStorage.setItem(INFERENCE_CACHE_KEY, JSON.stringify(cache));
    } catch (_) {}
  } else {
    localStorage.removeItem(INFERENCE_CACHE_KEY);
  }
}

// ─── ML Inference Pipeline ─────────────────────────────────────────────────────────

/**
 * Runs complete ML inference pipeline for a resume.
 * Combines local ML predictions, trained model predictions, and Groq predictions.
 *
 * @param {object} structuredResume - Structured resume data
 * @param {object} options - Inference options
 * @returns {object} Complete inference result
 */
export async function runMlInference(structuredResume, options = {}) {
  const {
    useTrainedModels = true,
    useGroqPredictions = true,
    forceRegenerate = false,
  } = options;

  if (!structuredResume) {
    throw new Error("Structured resume data is required");
  }

  // Generate resume hash for caching
  const resumeText = localStorage.getItem("APPLYSMART_RESUME_TEXT") || "";
  const resumeHash = createResumeHash(resumeText);
  const currentModelVersion = getModelVersion() || "v1.0";

  // Check cache first
  if (!forceRegenerate) {
    const cached = getCachedInference(resumeHash, currentModelVersion);
    if (cached) {
      return {
        ...cached,
        source: "cache",
        cachedAt: cached.cachedAt,
      };
    }
  }

  // Generate feature vector
  const featureVector = generateCandidateFeatureVector(structuredResume);

  // Compute local ML predictions (always available)
  const groqScores = structuredResume.scores || {};
  const localMlPredictions = computeMlPredictions(featureVector, groqScores);

  // Get trained model predictions if available and requested
  let trainedModelPredictions = null;
  if (useTrainedModels) {
    trainedModelPredictions = await getTrainedModelPredictions(featureVector, structuredResume);
  }

  // Combine predictions with weighted averaging
  const combinedPredictions = combinePredictions(
    localMlPredictions,
    trainedModelPredictions,
    groqScores,
    {
      useTrainedModels,
      useGroqPredictions,
    }
  );

  // Build inference result
  const inferenceResult = {
    resume_hash: resumeHash,
    model_version: currentModelVersion,
    prompt_version: structuredResume._promptVersion || "v2.0",
    feature_vector: featureVector,
    predictions: {
      local_ml: localMlPredictions,
      trained_models: trainedModelPredictions,
      groq: useGroqPredictions ? groqScores : null,
      combined: combinedPredictions,
    },
    metadata: {
      inference_at: new Date().toISOString(),
      used_trained_models: useTrainedModels && trainedModelPredictions !== null,
      used_groq_predictions: useGroqPredictions,
      prediction_sources: getPredictionSources(localMlPredictions, trainedModelPredictions, groqScores),
    },
  };

  // Cache the result
  saveCachedInference(resumeHash, currentModelVersion, inferenceResult);

  // Also save to legacy ML predictions key for backward compatibility
  saveMlPredictions(combinedPredictions);

  return inferenceResult;
}

/**
 * Gets predictions from trained models for all target columns.
 * @param {object} featureVector - Feature vector
 * @param {object} structuredResume - Structured resume
 * @returns {object|null} Trained model predictions
 */
async function getTrainedModelPredictions(featureVector, structuredResume) {
  const targetColumns = [
    "interview_probability",
    "ats_pass_probability",
    "shortlist_probability",
    "recruiter_interest_score",
    "resume_quality_percentile",
    "job_match_score",
  ];

  const predictions = {};
  let hasValidModel = false;

  for (const target of targetColumns) {
    try {
      // Try logistic regression first
      const lrModel = loadModel(target, "logistic");
      if (lrModel) {
        const X = [Object.values(featureVector)];
        const lrPrediction = predictWithModel(target, "logistic", X);
        predictions[target] = lrPrediction[0];
        hasValidModel = true;
      } else {
        // Fall back to random forest
        const rfModel = loadModel(target, "randomforest");
        if (rfModel) {
          const X = [Object.values(featureVector)];
          const rfPrediction = predictWithModel(target, "randomforest", X);
          predictions[target] = rfPrediction[0];
          hasValidModel = true;
        }
      }
    } catch (error) {
      // Model not available or prediction failed, skip
      predictions[target] = null;
    }
  }

  return hasValidModel ? predictions : null;
}

/**
 * Combines predictions from multiple sources with weighted averaging.
 * @param {object} localMl - Local ML predictions
 * @param {object|null} trainedModels - Trained model predictions
 * @param {object} groq - Groq predictions
 * @param {object} options - Combination options
 * @returns {object} Combined predictions
 */
function combinePredictions(localMl, trainedModels, groq, options) {
  const combined = {};
  const targets = [
    "interview_probability",
    "ats_pass_probability",
    "shortlist_probability",
    "recruiter_interest_score",
    "resume_quality_percentile",
    "job_match_score",
  ];

  for (const target of targets) {
    const localValue = localMl[target] || 0;
    const trainedValue = trainedModels?.[target] || null;
    const groqValue = groq[target] || null;

    if (trainedValue !== null && groqValue !== null) {
      // All three available: 40% trained, 30% local, 30% Groq
      combined[target] = Math.round((trainedValue * 0.4) + (localValue * 0.3) + (groqValue * 0.3));
    } else if (trainedValue !== null) {
      // Trained + local: 60% trained, 40% local
      combined[target] = Math.round((trainedValue * 0.6) + (localValue * 0.4));
    } else if (groqValue !== null) {
      // Groq + local: 60% Groq, 40% local
      combined[target] = Math.round((groqValue * 0.6) + (localValue * 0.4));
    } else {
      // Only local available
      combined[target] = localValue;
    }
  }

  return combined;
}

/**
 * Gets list of prediction sources used.
 * @param {object} localMl - Local ML predictions
 * @param {object|null} trainedModels - Trained model predictions
 * @param {object} groq - Groq predictions
 * @returns {string[]} List of sources
 */
function getPredictionSources(localMl, trainedModels, groq) {
  const sources = ["local_ml"];
  
  if (trainedModels && Object.keys(trainedModels).some(k => trainedModels[k] !== null)) {
    sources.push("trained_models");
  }
  
  if (groq && Object.keys(groq).some(k => groq[k] !== undefined)) {
    sources.push("groq");
  }
  
  return sources;
}

// ─── Single Prediction Helpers ─────────────────────────────────────────────────────

/**
 * Gets interview probability prediction for a resume.
 * @param {object} structuredResume - Structured resume data
 * @param {boolean} useCache - Whether to use cached results
 * @returns {number} Interview probability (0-100)
 */
export async function getInterviewProbability(structuredResume, useCache = true) {
  const inference = await runMlInference(structuredResume, { forceRegenerate: !useCache });
  return inference.predictions.combined.interview_probability;
}

/**
 * Gets ATS pass probability prediction for a resume.
 * @param {object} structuredResume - Structured resume data
 * @param {boolean} useCache - Whether to use cached results
 * @returns {number} ATS pass probability (0-100)
 */
export async function getAtsPassProbability(structuredResume, useCache = true) {
  const inference = await runMlInference(structuredResume, { forceRegenerate: !useCache });
  return inference.predictions.combined.ats_pass_probability;
}

/**
 * Gets shortlist probability prediction for a resume.
 * @param {object} structuredResume - Structured resume data
 * @param {boolean} useCache - Whether to use cached results
 * @returns {number} Shortlist probability (0-100)
 */
export async function getShortlistProbability(structuredResume, useCache = true) {
  const inference = await runMlInference(structuredResume, { forceRegenerate: !useCache });
  return inference.predictions.combined.shortlist_probability;
}

/**
 * Gets recruiter interest score for a resume.
 * @param {object} structuredResume - Structured resume data
 * @param {boolean} useCache - Whether to use cached results
 * @returns {number} Recruiter interest score (0-100)
 */
export async function getRecruiterInterestScore(structuredResume, useCache = true) {
  const inference = await runMlInference(structuredResume, { forceRegenerate: !useCache });
  return inference.predictions.combined.recruiter_interest_score;
}

/**
 * Gets resume quality percentile for a resume.
 * @param {object} structuredResume - Structured resume data
 * @param {boolean} useCache - Whether to use cached results
 * @returns {number} Resume quality percentile (0-100)
 */
export async function getResumeQualityPercentile(structuredResume, useCache = true) {
  const inference = await runMlInference(structuredResume, { forceRegenerate: !useCache });
  return inference.predictions.combined.resume_quality_percentile;
}

/**
 * Gets job match score for a resume (general, without specific job).
 * @param {object} structuredResume - Structured resume data
 * @param {boolean} useCache - Whether to use cached results
 * @returns {number} Job match score (0-100)
 */
export async function getJobMatchScore(structuredResume, useCache = true) {
  const inference = await runMlInference(structuredResume, { forceRegenerate: !useCache });
  return inference.predictions.combined.job_match_score;
}

// ─── Batch Inference ───────────────────────────────────────────────────────────────

/**
 * Runs inference on multiple resumes at once.
 * @param {object[]} structuredResumes - Array of structured resumes
 * @param {object} options - Inference options
 * @returns {object[]} Array of inference results
 */
export async function runBatchInference(structuredResumes, options = {}) {
  const results = [];
  
  for (const resume of structuredResumes) {
    try {
      const result = await runMlInference(resume, options);
      results.push(result);
    } catch (error) {
      console.error(`Inference failed for resume:`, error);
      results.push({
        error: error.message,
        resume_hash: resume._hash,
      });
    }
  }
  
  return results;
}

// ─── Model Version Validation ───────────────────────────────────────────────────

/**
 * Validates if cached inference is still valid for current model version.
 * @param {string} resumeHash - Resume hash
 * @returns {boolean}
 */
export function isCachedInferenceValid(resumeHash) {
  const currentModelVersion = getModelVersion() || "v1.0";
  const cached = getCachedInference(resumeHash, currentModelVersion);
  return cached !== null;
}

/**
 * Invalidates cached inference when model version changes.
 * Call this after retraining models.
 */
export function invalidateInferenceCache() {
  localStorage.removeItem(INFERENCE_CACHE_KEY);
  localStorage.setItem(INFERENCE_VERSION_KEY, getModelVersion() || "v1.0");
}

/**
 * Gets current inference version.
 * @returns {string|null}
 */
export function getInferenceVersion() {
  return localStorage.getItem(INFERENCE_VERSION_KEY);
}
