/**
 * feedbackLoop.js — Feedback Loop for Model Retraining
 *
 * Monitors prediction accuracy and triggers model retraining when needed.
 * Tracks model performance over time and supports automatic/manual retraining.
 *
 * ARCHITECTURE RULE:
 * - Monitor prediction accuracy from outcome tracking
 * - Trigger retraining when accuracy drops below threshold
 * - Track model performance history
 * - Support automatic and manual retraining
 * - Log retraining history for auditability
 */

import { computePredictionAccuracy, buildTrainingDatasetFromOutcomes } from "./outcomeTracking.js";
import { trainModel, evaluateModel, getAllModels, getModelVersion } from "./mlTraining.js";
import { invalidateInferenceCache } from "./mlInference.js";

const FEEDBACK_LOOP_KEY = "APPLYSMART_FEEDBACK_LOOP";
const RETRAINING_HISTORY_KEY = "APPLYSMART_RETRAINING_HISTORY";

// ─── Feedback Loop Configuration ─────────────────────────────────────────────────

const DEFAULT_CONFIG = {
  accuracyThreshold: 0.70, // Retrain if accuracy drops below 70%
  minSamplesForRetraining: 10, // Minimum outcomes needed before retraining
  autoRetrain: false, // Automatic retraining disabled by default
  checkInterval: 86400000, // Check daily (24 hours in ms)
  targetColumns: ["interview_probability", "ats_pass_probability", "shortlist_probability"],
};

// ─── Feedback Loop Management ─────────────────────────────────────────────────────

/**
 * Gets feedback loop configuration.
 * @returns {object} Configuration
 */
export function getFeedbackLoopConfig() {
  try {
    const config = JSON.parse(localStorage.getItem(FEEDBACK_LOOP_KEY) || "{}");
    return { ...DEFAULT_CONFIG, ...config };
  } catch (_) {
    return DEFAULT_CONFIG;
  }
}

/**
 * Sets feedback loop configuration.
 * @param {object} config - Configuration updates
 */
export function setFeedbackLoopConfig(config) {
  try {
    const current = getFeedbackLoopConfig();
    const updated = { ...current, ...config };
    localStorage.setItem(FEEDBACK_LOOP_KEY, JSON.stringify(updated));
  } catch (error) {
    console.error("Failed to save feedback loop config:", error);
  }
}

/**
 * Checks if retraining is needed based on current accuracy.
 * @param {string} targetColumn - Target prediction column
 * @returns {object} Retraining assessment
 */
export function checkRetrainingNeeded(targetColumn = "interview_probability") {
  const config = getFeedbackLoopConfig();
  const accuracy = computePredictionAccuracy(targetColumn);

  const needsRetraining = 
    accuracy.total_samples >= config.minSamplesForRetraining &&
    accuracy.accuracy < config.accuracyThreshold;

  return {
    needsRetraining,
    currentAccuracy: accuracy.accuracy,
    threshold: config.accuracyThreshold,
    totalSamples: accuracy.total_samples,
    targetColumn,
    recommendation: needsRetraining 
      ? "Retraining recommended: accuracy below threshold"
      : "No retraining needed: accuracy acceptable",
  };
}

/**
 * Runs feedback loop check for all target columns.
 * @returns {object[]} Assessment for each target
 */
export function runFeedbackLoopCheck() {
  const config = getFeedbackLoopConfig();
  const assessments = [];

  for (const target of config.targetColumns) {
    const assessment = checkRetrainingNeeded(target);
    assessments.push(assessment);
  }

  const anyNeedsRetraining = assessments.some(a => a.needsRetraining);

  // Auto-retrain if enabled and needed
  if (anyNeedsRetraining && config.autoRetrain) {
    triggerAutomaticRetraining(assessments.filter(a => a.needsRetraining));
  }

  return {
    assessments,
    anyNeedsRetraining,
    checkedAt: new Date().toISOString(),
  };
}

// ─── Retraining Triggering ─────────────────────────────────────────────────────────

/**
 * Triggers manual retraining for specific targets.
 * @param {string[]} targetColumns - Target columns to retrain
 * @param {string} modelType - Model type to use
 * @param {object} trainingOptions - Training options
 * @returns {object} Retraining results
 */
export async function triggerManualRetraining(targetColumns, modelType = "logistic", trainingOptions = {}) {
  const results = [];
  const timestamp = new Date().toISOString();

  for (const target of targetColumns) {
    try {
      // Build training dataset from outcomes
      const dataset = buildTrainingDatasetFromOutcomes(target);
      
      if (dataset.X.length < 10) {
        results.push({
          target,
          status: "skipped",
          reason: "Insufficient training data",
          sampleCount: dataset.X.length,
        });
        continue;
      }

      // Train model
      const trainingResult = trainModel(modelType, target, {
        ...trainingOptions,
        epochs: 100,
        learningRate: 0.01,
      });

      // Evaluate model
      const evaluation = evaluateModel(target, modelType);

      results.push({
        target,
        status: "success",
        trainingResult,
        evaluation,
        sampleCount: dataset.X.length,
      });

      // Log to retraining history
      logRetrainingEvent({
        type: "manual",
        target,
        modelType,
        timestamp,
        trainingResult,
        evaluation,
      });

    } catch (error) {
      results.push({
        target,
        status: "failed",
        error: error.message,
      });
    }
  }

  // Invalidate inference cache after retraining
  invalidateInferenceCache();

  return {
    results,
    timestamp,
    totalTargets: targetColumns.length,
    successful: results.filter(r => r.status === "success").length,
    failed: results.filter(r => r.status === "failed").length,
  };
}

/**
 * Triggers automatic retraining based on feedback loop.
 * @param {object[]} assessments - Feedback loop assessments
 * @returns {object} Retraining results
 */
async function triggerAutomaticRetraining(assessments) {
  const targetsToRetrain = assessments.map(a => a.targetColumn);
  const config = getFeedbackLoopConfig();

  return await triggerManualRetraining(
    targetsToRetrain,
    "logistic",
    {
      epochs: 100,
      learningRate: 0.01,
    }
  );
}

// ─── Retraining History ─────────────────────────────────────────────────────────────

/**
 * Logs a retraining event to history.
 * @param {object} event - Retraining event data
 */
export function logRetrainingEvent(event) {
  try {
    const history = getRetrainingHistory();
    history.push({
      ...event,
      id: generateEventId(),
    });
    localStorage.setItem(RETRAINING_HISTORY_KEY, JSON.stringify(history));
  } catch (error) {
    console.error("Failed to log retraining event:", error);
  }
}

/**
 * Gets retraining history.
 * @param {number} limit - Maximum number of events to return
 * @returns {object[]} Retraining history
 */
export function getRetrainingHistory(limit = 50) {
  try {
    const raw = localStorage.getItem(RETRAINING_HISTORY_KEY);
    const history = raw ? JSON.parse(raw) : [];
    return history.slice(-limit);
  } catch (_) {
    return [];
  }
}

/**
 * Clears retraining history.
 */
export function clearRetrainingHistory() {
  localStorage.removeItem(RETRAINING_HISTORY_KEY);
}

// ─── Model Performance Tracking ───────────────────────────────────────────────────

/**
 * Tracks model performance over time.
 * @param {string} targetColumn - Target column
 * @param {number} windowDays - Time window in days
 * @returns {object} Performance metrics
 */
export function trackModelPerformance(targetColumn = "interview_probability", windowDays = 30) {
  const history = getRetrainingHistory(100);
  const cutoffDate = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000);

  const relevantEvents = history.filter(event => {
    const eventDate = new Date(event.timestamp);
    return event.target === targetColumn && eventDate >= cutoffDate;
  });

  if (relevantEvents.length === 0) {
    return {
      targetColumn,
      windowDays,
      eventCount: 0,
      avgAccuracy: 0,
      bestAccuracy: 0,
      worstAccuracy: 0,
      trend: "insufficient_data",
    };
  }

  const accuracies = relevantEvents
    .map(e => e.evaluation?.accuracy || 0)
    .filter(a => a > 0);

  const avgAccuracy = accuracies.reduce((a, b) => a + b, 0) / accuracies.length;
  const bestAccuracy = Math.max(...accuracies);
  const worstAccuracy = Math.min(...accuracies);

  // Determine trend
  const recent = accuracies.slice(-5);
  const older = accuracies.slice(0, -5);
  const recentAvg = recent.length > 0 ? recent.reduce((a, b) => a + b, 0) / recent.length : 0;
  const olderAvg = older.length > 0 ? older.reduce((a, b) => a + b, 0) / older.length : 0;
  
  let trend = "stable";
  if (recentAvg > olderAvg + 0.05) trend = "improving";
  else if (recentAvg < olderAvg - 0.05) trend = "declining";

  return {
    targetColumn,
    windowDays,
    eventCount: relevantEvents.length,
    avgAccuracy: parseFloat(avgAccuracy.toFixed(4)),
    bestAccuracy: parseFloat(bestAccuracy.toFixed(4)),
    worstAccuracy: parseFloat(worstAccuracy.toFixed(4)),
    trend,
    recentEvents: relevantEvents.slice(-5),
  };
}

/**
 * Gets performance report for all target columns.
 * @param {number} windowDays - Time window in days
 * @returns {object} Performance report
 */
export function getPerformanceReport(windowDays = 30) {
  const config = getFeedbackLoopConfig();
  const report = {
    windowDays,
    targets: {},
    summary: {
      totalRetrainings: 0,
      avgAccuracyAcrossTargets: 0,
    },
  };

  for (const target of config.targetColumns) {
    report.targets[target] = trackModelPerformance(target, windowDays);
  }

  const accuracies = Object.values(report.targets).map(t => t.avgAccuracy);
  report.summary.avgAccuracyAcrossTargets = accuracies.length > 0 
    ? parseFloat((accuracies.reduce((a, b) => a + b, 0) / accuracies.length).toFixed(4))
    : 0;

  const history = getRetrainingHistory(1000);
  const cutoffDate = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000);
  report.summary.totalRetrainings = history.filter(e => new Date(e.timestamp) >= cutoffDate).length;

  return report;
}

// ─── Model Comparison ───────────────────────────────────────────────────────────

/**
 * Compares performance between different model versions.
 * @param {string} targetColumn - Target column
 * @returns {object} Comparison results
 */
export function compareModelVersions(targetColumn = "interview_probability") {
  const history = getRetrainingHistory(100);
  const targetEvents = history.filter(e => e.target === targetColumn);

  if (targetEvents.length === 0) {
    return {
      targetColumn,
      message: "No retraining history available for comparison",
    };
  }

  // Group by model version
  const byVersion = {};
  for (const event of targetEvents) {
    const version = event.modelVersion || "unknown";
    if (!byVersion[version]) {
      byVersion[version] = {
        version,
        events: [],
        accuracies: [],
        avgAccuracy: 0,
        eventCount: 0,
      };
    }
    byVersion[version].events.push(event);
    if (event.evaluation?.accuracy) {
      byVersion[version].accuracies.push(event.evaluation.accuracy);
    }
  }

  // Compute statistics for each version
  for (const version of Object.values(byVersion)) {
    version.eventCount = version.events.length;
    version.avgAccuracy = version.accuracies.length > 0
      ? parseFloat((version.accuracies.reduce((a, b) => a + b, 0) / version.accuracies.length).toFixed(4))
      : 0;
  }

  // Sort by average accuracy
  const sortedVersions = Object.values(byVersion).sort((a, b) => b.avgAccuracy - a.avgAccuracy);

  return {
    targetColumn,
    versions: sortedVersions,
    bestVersion: sortedVersions[0],
    worstVersion: sortedVersions[sortedVersions.length - 1],
  };
}

// ─── Utility Functions ───────────────────────────────────────────────────────────

/**
 * Generates a unique event ID.
 * @returns {string}
 */
function generateEventId() {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `event_${timestamp}_${random}`;
}

/**
 * Gets current model version.
 * @returns {string|null}
 */
export function getCurrentModelVersion() {
  return getModelVersion();
}

/**
 * Resets feedback loop configuration to defaults.
 */
export function resetFeedbackLoopConfig() {
  localStorage.removeItem(FEEDBACK_LOOP_KEY);
}

/**
 * Gets feedback loop status summary.
 * @returns {object} Status summary
 */
export function getFeedbackLoopStatus() {
  const config = getFeedbackLoopConfig();
  const currentAccuracy = computePredictionAccuracy();
  const history = getRetrainingHistory(10);

  return {
    config,
    currentAccuracy,
    recentRetrainings: history.length,
    lastRetraining: history.length > 0 ? history[history.length - 1] : null,
    modelVersion: getCurrentModelVersion(),
  };
}
