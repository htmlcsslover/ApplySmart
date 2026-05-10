/**
 * mlDatasetBuilder.js — ML Dataset Builder for Resume Intelligence System
 *
 * Builds training datasets from structured resume data and feature vectors.
 * Supports incremental dataset building, version tracking, and data export.
 *
 * ARCHITECTURE RULE:
 * - Reuses existing structured resume data from localStorage
 * - Builds training datasets incrementally (no duplicate data)
 * - Tracks dataset versions for model training reproducibility
 * - Exports data in ML-friendly formats (JSON, CSV-ready)
 */

import { getStructuredResumeByHash, getResumeVersions } from "../resume/resumeStorage.js";
import { generateCandidateFeatureVector } from "./featureEngineering.js";
import { computeMlPredictions, buildTrainingDataRow } from "./featureEngineering.js";

const ML_DATASET_KEY = "APPLYSMART_ML_DATASET";
const DATASET_VERSION_KEY = "APPLYSMART_DATASET_VERSION";

// ─── Dataset Building ───────────────────────────────────────────────────────────

/**
 * Builds ML training dataset from all available structured resumes in localStorage.
 * Collects feature vectors, predictions, and metadata for each resume.
 *
 * @param {object} options - Build options
 * @param {boolean} options.includeGroqScores - Include Groq predictions in dataset
 * @param {boolean} options.includeOutcomes - Include outcome data (if available)
 * @param {string} options.minVersion - Minimum dataset version to include
 * @returns {object} Built dataset with metadata
 */
export function buildMlDataset(options = {}) {
  const {
    includeGroqScores = true,
    includeOutcomes = true,
    minVersion = null,
  } = options;

  const dataset = {
    version: generateDatasetVersion(),
    built_at: new Date().toISOString(),
    total_resumes: 0,
    training_rows: [],
    feature_columns: getFeatureColumnNames(),
    target_columns: getTargetColumnNames(),
    metadata: {
      include_groq_scores: includeGroqScores,
      include_outcomes: includeOutcomes,
      min_version: minVersion,
    },
  };

  // Get all resume versions from localStorage
  const resumeVersions = getResumeVersions();
  const resumeHashes = Object.keys(resumeVersions);

  for (const hash of resumeHashes) {
    const versionInfo = resumeVersions[hash];
    
    // Skip if version filter is set and doesn't match
    if (minVersion && versionInfo.promptVersion !== minVersion) {
      continue;
    }

    // Get structured resume data
    const structuredData = getStructuredResumeByHash(hash);
    if (!structuredData) continue;

    // Generate feature vector
    const featureVector = generateCandidateFeatureVector(structuredData);
    
    // Get Groq scores if available and requested
    const groqScores = includeGroqScores ? (structuredData.scores || {}) : {};
    
    // Compute ML predictions
    const predictions = computeMlPredictions(featureVector, groqScores);
    
    // Get outcome data if available
    const outcome = includeOutcomes ? getOutcomeForResume(hash) : null;
    
    // Build training row
    const trainingRow = buildTrainingDataRow(structuredData, featureVector, predictions, outcome);
    trainingRow.resume_hash = hash;
    trainingRow.prompt_version = versionInfo.promptVersion;
    trainingRow.model_version = versionInfo.modelVersion;
    
    dataset.training_rows.push(trainingRow);
    dataset.total_resumes++;
  }

  return dataset;
}

/**
 * Saves ML dataset to localStorage.
 * @param {object} dataset
 */
export function saveMlDataset(dataset) {
  try {
    localStorage.setItem(ML_DATASET_KEY, JSON.stringify(dataset));
    localStorage.setItem(DATASET_VERSION_KEY, dataset.version);
  } catch (error) {
    console.error("Failed to save ML dataset:", error);
  }
}

/**
 * Retrieves saved ML dataset.
 * @returns {object|null}
 */
export function getMlDataset() {
  try {
    const raw = localStorage.getItem(ML_DATASET_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

/**
 * Gets current dataset version.
 * @returns {string|null}
 */
export function getDatasetVersion() {
  return localStorage.getItem(DATASET_VERSION_KEY);
}

/**
 * Generates a unique dataset version identifier.
 * @returns {string}
 */
function generateDatasetVersion() {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const random = Math.random().toString(36).substring(2, 8);
  return `dataset_${timestamp}_${random}`;
}

/**
 * Gets feature column names for ML training.
 * @returns {string[]}
 */
function getFeatureColumnNames() {
  return [
    "yearsExperience",
    "technicalSkillCount",
    "frontendStrength",
    "backendStrength",
    "uiuxStrength",
    "cloudStrength",
    "aiStrength",
    "leadershipStrength",
    "communicationStrength",
    "projectComplexity",
    "metricDensity",
    "atsScore",
    "resumeReadability",
    "careerConsistency",
    "seniorityScore",
    "recruiterConfidence",
    "teamworkSignal",
    "ownershipSignal",
    "innovationSignal",
    "businessImpactSignal",
    "growthSignal",
    "technicalDepthSignal",
  ];
}

/**
 * Gets target column names for ML training.
 * @returns {string[]}
 */
function getTargetColumnNames() {
  return [
    "interview_probability",
    "ats_pass_probability",
    "shortlist_probability",
    "recruiter_interest_score",
    "resume_quality_percentile",
    "job_match_score",
  ];
}

/**
 * Gets outcome data for a specific resume hash.
 * Currently returns null as outcome tracking is not yet implemented.
 * This will be populated when Phase 3 outcome tracking is added.
 *
 * @param {string} hash - Resume hash
 * @returns {object|null}
 */
function getOutcomeForResume(hash) {
  // TODO: Implement when outcome tracking is added in Phase 3
  // For now, return null to indicate no outcome data available
  return null;
}

// ─── Dataset Export ──────────────────────────────────────────────────────────────

/**
 * Exports dataset as JSON string.
 * @param {object} dataset
 * @returns {string}
 */
export function exportDatasetAsJson(dataset) {
  return JSON.stringify(dataset, null, 2);
}

/**
 * Exports dataset as CSV string (features only).
 * @param {object} dataset
 * @returns {string}
 */
export function exportDatasetAsCsv(dataset) {
  if (!dataset || !dataset.training_rows || dataset.training_rows.length === 0) {
    return "";
  }

  const headers = [
    ...getFeatureColumnNames(),
    ...getTargetColumnNames(),
    "resume_hash",
    "prompt_version",
    "model_version",
  ];

  const rows = dataset.training_rows.map(row => {
    const featureValues = getFeatureColumnNames().map(col => 
      row.features[col] ?? 0
    );
    const targetValues = getTargetColumnNames().map(col =>
      row.predictions[col] ?? 0
    );
    
    return [
      ...featureValues,
      ...targetValues,
      row.resume_hash,
      row.prompt_version,
      row.model_version,
    ];
  });

  const csvRows = [headers, ...rows];
  return csvRows.map(row => row.join(",")).join("\n");
}

/**
 * Exports dataset for specific ML framework.
 * @param {object} dataset
 * @param {string} framework - 'sklearn', 'tensorflow', 'pytorch', 'xgboost'
 * @returns {object} Framework-specific export
 */
export function exportDatasetForFramework(dataset, framework = "sklearn") {
  if (!dataset || !dataset.training_rows) {
    return null;
  }

  switch (framework) {
    case "sklearn":
      return exportForSklearn(dataset);
    case "tensorflow":
      return exportForTensorFlow(dataset);
    case "pytorch":
      return exportForPyTorch(dataset);
    case "xgboost":
      return exportForXGBoost(dataset);
    default:
      return exportForSklearn(dataset);
  }
}

function exportForSklearn(dataset) {
  const featureNames = getFeatureColumnNames();
  const targetNames = getTargetColumnNames();

  const X = dataset.training_rows.map(row => 
    featureNames.map(col => row.features[col] ?? 0)
  );
  
  const y = dataset.training_rows.map(row =>
    targetNames.map(col => row.predictions[col] ?? 0)
  );

  return {
    X,
    y,
    feature_names: featureNames,
    target_names: targetNames,
    metadata: dataset.metadata,
  };
}

function exportForTensorFlow(dataset) {
  const sklearnExport = exportForSklearn(dataset);
  return {
    ...sklearnExport,
    format: "tensorflow",
    X_shape: [sklearnExport.X.length, sklearnExport.feature_names.length],
    y_shape: [sklearnExport.y.length, sklearnExport.target_names.length],
  };
}

function exportForPyTorch(dataset) {
  const sklearnExport = exportForSklearn(dataset);
  return {
    ...sklearnExport,
    format: "pytorch",
    X_tensor: sklearnExport.X,
    y_tensor: sklearnExport.y,
  };
}

function exportForXGBoost(dataset) {
  const sklearnExport = exportForSklearn(dataset);
  return {
    ...sklearnExport,
    format: "xgboost",
    dmatrix_compatible: true,
  };
}

// ─── Dataset Statistics ───────────────────────────────────────────────────────────

/**
 * Computes dataset statistics.
 * @param {object} dataset
 * @returns {object} Statistics
 */
export function computeDatasetStatistics(dataset) {
  if (!dataset || !dataset.training_rows || dataset.training_rows.length === 0) {
    return null;
  }

  const rows = dataset.training_rows;
  const featureNames = getFeatureColumnNames();
  const targetNames = getTargetColumnNames();

  const featureStats = {};
  const targetStats = {};

  // Compute statistics for each feature
  for (const col of featureNames) {
    const values = rows.map(row => row.features[col] ?? 0);
    featureStats[col] = computeColumnStatistics(values);
  }

  // Compute statistics for each target
  for (const col of targetNames) {
    const values = rows.map(row => row.predictions[col] ?? 0);
    targetStats[col] = computeColumnStatistics(values);
  }

  return {
    total_samples: rows.length,
    feature_statistics: featureStats,
    target_statistics: targetStats,
    dataset_version: dataset.version,
    built_at: dataset.built_at,
  };
}

function computeColumnStatistics(values) {
  if (values.length === 0) {
    return { count: 0, mean: 0, std: 0, min: 0, max: 0 };
  }

  const sum = values.reduce((a, b) => a + b, 0);
  const mean = sum / values.length;
  const variance = values.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / values.length;
  const std = Math.sqrt(variance);
  const min = Math.min(...values);
  const max = Math.max(...values);

  return {
    count: values.length,
    mean: parseFloat(mean.toFixed(4)),
    std: parseFloat(std.toFixed(4)),
    min: parseFloat(min.toFixed(4)),
    max: parseFloat(max.toFixed(4)),
  };
}

// ─── Incremental Dataset Building ───────────────────────────────────────────────────

/**
 * Adds a new resume to the dataset incrementally.
 * @param {string} hash - Resume hash
 * @param {object} structuredData - Structured resume data
 * @param {object} options - Build options
 * @returns {object} Updated dataset
 */
export function addResumeToDataset(hash, structuredData, options = {}) {
  const existingDataset = getMlDataset() || {
    version: generateDatasetVersion(),
    built_at: new Date().toISOString(),
    total_resumes: 0,
    training_rows: [],
    feature_columns: getFeatureColumnNames(),
    target_columns: getTargetColumnNames(),
    metadata: {},
  };

  // Check if resume already exists in dataset
  const alreadyExists = existingDataset.training_rows.some(row => row.resume_hash === hash);
  if (alreadyExists) {
    return existingDataset;
  }

  // Generate feature vector and predictions
  const featureVector = generateCandidateFeatureVector(structuredData);
  const groqScores = options.includeGroqScores !== false ? (structuredData.scores || {}) : {};
  const predictions = computeMlPredictions(featureVector, groqScores);
  const outcome = options.includeOutcomes ? getOutcomeForResume(hash) : null;

  // Build training row
  const trainingRow = buildTrainingDataRow(structuredData, featureVector, predictions, outcome);
  trainingRow.resume_hash = hash;
  trainingRow.prompt_version = structuredData._promptVersion || "v2.0";
  trainingRow.model_version = structuredData._modelVersion || "v1.0";

  // Add to dataset
  existingDataset.training_rows.push(trainingRow);
  existingDataset.total_resumes++;
  existingDataset.built_at = new Date().toISOString();

  // Save updated dataset
  saveMlDataset(existingDataset);

  return existingDataset;
}
