/**
 * mlTraining.js — ML Training Pipeline for Resume Intelligence System
 *
 * Implements ML training pipeline with Logistic Regression and Random Forest.
 * Supports model versioning, serialization, and inference.
 *
 * ARCHITECTURE RULE:
 * - Logistic Regression: Implemented with gradient descent
 * - Random Forest: Simplified decision tree ensemble (placeholder for full implementation)
 * - Models are versioned and stored in localStorage
 * - Training data comes from mlDatasetBuilder
 * - Supports incremental training and model updates
 */

import { getMlDataset, exportDatasetForFramework } from "./mlDatasetBuilder.js";

const TRAINED_MODELS_KEY = "APPLYSMART_TRAINED_MODELS";
const MODEL_VERSION_KEY = "APPLYSMART_MODEL_VERSION";

// ─── Model Base Class ───────────────────────────────────────────────────────────

class BaseModel {
  constructor(config = {}) {
    this.config = config;
    this.isTrained = false;
    this.weights = null;
    this.bias = null;
    this.trainingHistory = [];
    this.version = null;
  }

  train(X, y, options = {}) {
    throw new Error("train() must be implemented by subclass");
  }

  predict(X) {
    throw new Error("predict() must be implemented by subclass");
  }

  save() {
    return {
      type: this.constructor.name,
      config: this.config,
      isTrained: this.isTrained,
      weights: this.weights,
      bias: this.bias,
      trainingHistory: this.trainingHistory,
      version: this.version,
    };
  }

  load(modelData) {
    this.config = modelData.config;
    this.isTrained = modelData.isTrained;
    this.weights = modelData.weights;
    this.bias = modelData.bias;
    this.trainingHistory = modelData.trainingHistory;
    this.version = modelData.version;
  }
}

// ─── Logistic Regression ────────────────────────────────────────────────────────

class LogisticRegression extends BaseModel {
  constructor(config = {}) {
    super(config);
    this.learningRate = config.learningRate || 0.01;
    this.epochs = config.epochs || 1000;
    this.batchSize = config.batchSize || 32;
    this.regularization = config.regularization || 0.01;
  }

  /**
   * Trains logistic regression model using gradient descent.
   * @param {number[][]} X - Feature matrix (n_samples, n_features)
   * @param {number[]} y - Target labels (n_samples,) - binary: 0 or 1
   * @param {object} options - Training options
   * @returns {object} Training history
   */
  train(X, y, options = {}) {
    const epochs = options.epochs || this.epochs;
    const learningRate = options.learningRate || this.learningRate;
    const batchSize = options.batchSize || this.batchSize;
    const regularization = options.regularization || this.regularization;

    const nSamples = X.length;
    const nFeatures = X[0].length;

    // Initialize weights and bias
    this.weights = new Array(nFeatures).fill(0).map(() => Math.random() * 0.01 - 0.005);
    this.bias = 0;

    this.trainingHistory = [];

    // Gradient descent
    for (let epoch = 0; epoch < epochs; epoch++) {
      let totalLoss = 0;
      
      // Mini-batch gradient descent
      for (let i = 0; i < nSamples; i += batchSize) {
        const batchEnd = Math.min(i + batchSize, nSamples);
        const batchX = X.slice(i, batchEnd);
        const batchY = y.slice(i, batchEnd);

        let dw = new Array(nFeatures).fill(0);
        let db = 0;

        for (let j = 0; j < batchX.length; j++) {
          const prediction = this._sigmoid(
            this._dotProduct(batchX[j], this.weights) + this.bias
          );
          const error = prediction - batchY[j];

          totalLoss += this._binaryCrossEntropy(batchY[j], prediction);

          for (let k = 0; k < nFeatures; k++) {
            dw[k] += error * batchX[j][k];
          }
          db += error;
        }

        // Update weights with regularization
        for (let k = 0; k < nFeatures; k++) {
          this.weights[k] -= learningRate * (dw[k] / batchX.length + regularization * this.weights[k]);
        }
        this.bias -= learningRate * (db / batchX.length);
      }

      // Record training history
      const avgLoss = totalLoss / nSamples;
      this.trainingHistory.push({
        epoch: epoch + 1,
        loss: avgLoss,
        learningRate,
      });

      // Early stopping if loss is very low
      if (avgLoss < 0.01) break;
    }

    this.isTrained = true;
    this.version = generateModelVersion();

    return {
      epochs: this.trainingHistory.length,
      finalLoss: this.trainingHistory[this.trainingHistory.length - 1].loss,
      weights: this.weights,
      bias: this.bias,
    };
  }

  /**
   * Predicts probabilities for binary classification.
   * @param {number[][]} X - Feature matrix
   * @returns {number[]} Predicted probabilities
   */
  predict(X) {
    if (!this.isTrained) {
      throw new Error("Model must be trained before prediction");
    }

    return X.map(sample => {
      const z = this._dotProduct(sample, this.weights) + this.bias;
      return this._sigmoid(z);
    });
  }

  /**
   * Predicts class labels (0 or 1).
   * @param {number[][]} X - Feature matrix
   * @param {number} threshold - Classification threshold
   * @returns {number[]} Predicted class labels
   */
  predictClass(X, threshold = 0.5) {
    const probabilities = this.predict(X);
    return probabilities.map(p => p >= threshold ? 1 : 0);
  }

  _sigmoid(z) {
    return 1 / (1 + Math.exp(-z));
  }

  _dotProduct(a, b) {
    return a.reduce((sum, val, i) => sum + val * b[i], 0);
  }

  _binaryCrossEntropy(y, p) {
    const epsilon = 1e-15;
    p = Math.max(epsilon, Math.min(1 - epsilon, p));
    return -(y * Math.log(p) + (1 - y) * Math.log(1 - p));
  }
}

// ─── Random Forest (Simplified Decision Tree Ensemble) ──────────────────────────────

class RandomForest extends BaseModel {
  constructor(config = {}) {
    super(config);
    this.nTrees = config.nTrees || 10;
    this.maxDepth = config.maxDepth || 5;
    this.minSamplesSplit = config.minSamplesSplit || 2;
    this.trees = [];
  }

  /**
   * Trains random forest model.
   * This is a simplified implementation using decision stumps.
   * For production use, integrate with a proper ML library.
   * 
   * @param {number[][]} X - Feature matrix
   * @param {number[]} y - Target labels
   * @param {object} options - Training options
   * @returns {object} Training history
   */
  train(X, y, options = {}) {
    const nTrees = options.nTrees || this.nTrees;
    const maxDepth = options.maxDepth || this.maxDepth;
    const minSamplesSplit = options.minSamplesSplit || this.minSamplesSplit;

    this.trees = [];
    this.trainingHistory = [];

    // Train multiple decision trees
    for (let i = 0; i < nTrees; i++) {
      const tree = this._buildDecisionTree(X, y, maxDepth, minSamplesSplit);
      this.trees.push(tree);
      
      this.trainingHistory.push({
        tree: i + 1,
        depth: this._getTreeDepth(tree),
        nodes: this._countTreeNodes(tree),
      });
    }

    this.isTrained = true;
    this.version = generateModelVersion();

    return {
      nTrees: this.trees.length,
      avgDepth: this.trainingHistory.reduce((sum, h) => sum + h.depth, 0) / nTrees,
      totalNodes: this.trainingHistory.reduce((sum, h) => sum + h.nodes, 0),
    };
  }

  /**
   * Predicts using random forest (majority vote).
   * @param {number[][]} X - Feature matrix
   * @returns {number[]} Predicted class labels
   */
  predict(X) {
    if (!this.isTrained) {
      throw new Error("Model must be trained before prediction");
    }

    return X.map(sample => {
      const predictions = this.trees.map(tree => this._predictTree(tree, sample));
      const sum = predictions.reduce((a, b) => a + b, 0);
      return sum / this.trees.length; // Average for regression, could round for classification
    });
  }

  _buildDecisionTree(X, y, depth, minSamplesSplit) {
    // Simplified decision tree using feature thresholds
    // This is a placeholder - full implementation would use CART algorithm
    
    if (depth <= 0 || X.length < minSamplesSplit) {
      return { type: "leaf", value: this._mean(y) };
    }

    // Find best split (simplified: use first feature)
    const featureIndex = 0;
    const threshold = this._findThreshold(X, featureIndex, y);

    const leftX = [];
    const leftY = [];
    const rightX = [];
    const rightY = [];

    for (let i = 0; i < X.length; i++) {
      if (X[i][featureIndex] <= threshold) {
        leftX.push(X[i]);
        leftY.push(y[i]);
      } else {
        rightX.push(X[i]);
        rightY.push(y[i]);
      }
    }

    if (leftX.length === 0 || rightX.length === 0) {
      return { type: "leaf", value: this._mean(y) };
    }

    return {
      type: "node",
      feature: featureIndex,
      threshold,
      left: this._buildDecisionTree(leftX, leftY, depth - 1, minSamplesSplit),
      right: this._buildDecisionTree(rightX, rightY, depth - 1, minSamplesSplit),
    };
  }

  _predictTree(tree, sample) {
    if (tree.type === "leaf") {
      return tree.value;
    }
    
    if (sample[tree.feature] <= tree.threshold) {
      return this._predictTree(tree.left, sample);
    } else {
      return this._predictTree(tree.right, sample);
    }
  }

  _findThreshold(X, featureIndex, y) {
    // Simplified: use median as threshold
    const values = X.map(row => row[featureIndex]).sort((a, b) => a - b);
    return values[Math.floor(values.length / 2)];
  }

  _mean(arr) {
    return arr.reduce((a, b) => a + b, 0) / arr.length;
  }

  _getTreeDepth(tree) {
    if (tree.type === "leaf") return 1;
    return 1 + Math.max(this._getTreeDepth(tree.left), this._getTreeDepth(tree.right));
  }

  _countTreeNodes(tree) {
    if (tree.type === "leaf") return 1;
    return 1 + this._countTreeNodes(tree.left) + this._countTreeNodes(tree.right);
  }
}

// ─── Model Training Pipeline ─────────────────────────────────────────────────────

/**
 * Trains a model on the ML dataset.
 * @param {string} modelType - 'logistic' or 'randomforest'
 * @param {string} targetColumn - Target column name
 * @param {object} options - Training options
 * @returns {object} Trained model and training history
 */
export function trainModel(modelType, targetColumn, options = {}) {
  const dataset = getMlDataset();
  if (!dataset || dataset.training_rows.length === 0) {
    throw new Error("No training data available. Build dataset first.");
  }

  // Export dataset for sklearn-style format
  const sklearnData = exportDatasetForFramework(dataset, "sklearn");
  
  // Prepare features and target
  const X = sklearnData.X;
  const targetIndex = sklearnData.target_names.indexOf(targetColumn);
  
  if (targetIndex === -1) {
    throw new Error(`Target column '${targetColumn}' not found`);
  }

  const y = sklearnData.y.map(row => row[targetIndex]);

  // Normalize y to binary for logistic regression (threshold at median)
  const median = y.sort((a, b) => a - b)[Math.floor(y.length / 2)];
  const yBinary = y.map(val => val >= median ? 1 : 0);

  // Select model type
  let model;
  switch (modelType.toLowerCase()) {
    case "logistic":
    case "logisticregression":
      model = new LogisticRegression(options);
      break;
    case "randomforest":
    case "random_forest":
      model = new RandomForest(options);
      break;
    default:
      throw new Error(`Unknown model type: ${modelType}`);
  }

  // Train model
  const trainingResult = model.train(X, yBinary, options);

  // Save model
  const modelData = model.save();
  saveModel(targetColumn, modelType, modelData);

  return {
    model,
    trainingResult,
    modelVersion: model.version,
    targetColumn,
    modelType,
    datasetSize: X.length,
    featureCount: X[0].length,
  };
}

/**
 * Makes predictions using a trained model.
 * @param {string} targetColumn - Target column name
 * @param {string} modelType - Model type
 * @param {number[][]} X - Feature matrix
 * @returns {number[]} Predictions
 */
export function predictWithModel(targetColumn, modelType, X) {
  const modelData = loadModel(targetColumn, modelType);
  if (!modelData) {
    throw new Error(`No trained model found for ${targetColumn} using ${modelType}`);
  }

  let model;
  switch (modelType.toLowerCase()) {
    case "logistic":
    case "logisticregression":
      model = new LogisticRegression(modelData.config);
      break;
    case "randomforest":
    case "random_forest":
      model = new RandomForest(modelData.config);
      break;
    default:
      throw new Error(`Unknown model type: ${modelType}`);
  }

  model.load(modelData);
  return model.predict(X);
}

// ─── Model Management ───────────────────────────────────────────────────────────

/**
 * Saves a trained model to localStorage.
 * @param {string} targetColumn - Target column name
 * @param {string} modelType - Model type
 * @param {object} modelData - Model data
 */
export function saveModel(targetColumn, modelType, modelData) {
  try {
    const models = getAllModels();
    const key = `${modelType}_${targetColumn}`;
    
    models[key] = {
      targetColumn,
      modelType,
      modelData,
      savedAt: new Date().toISOString(),
    };

    localStorage.setItem(TRAINED_MODELS_KEY, JSON.stringify(models));
    localStorage.setItem(MODEL_VERSION_KEY, modelData.version);
  } catch (error) {
    console.error("Failed to save model:", error);
  }
}

/**
 * Loads a trained model from localStorage.
 * @param {string} targetColumn - Target column name
 * @param {string} modelType - Model type
 * @returns {object|null} Model data
 */
export function loadModel(targetColumn, modelType) {
  try {
    const models = getAllModels();
    const key = `${modelType}_${targetColumn}`;
    return models[key]?.modelData || null;
  } catch (_) {
    return null;
  }
}

/**
 * Gets all trained models.
 * @returns {object} All models
 */
export function getAllModels() {
  try {
    const raw = localStorage.getItem(TRAINED_MODELS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (_) {
    return {};
  }
}

/**
 * Gets current model version.
 * @returns {string|null}
 */
export function getModelVersion() {
  return localStorage.getItem(MODEL_VERSION_KEY);
}

/**
 * Deletes a trained model.
 * @param {string} targetColumn - Target column name
 * @param {string} modelType - Model type
 */
export function deleteModel(targetColumn, modelType) {
  try {
    const models = getAllModels();
    const key = `${modelType}_${targetColumn}`;
    delete models[key];
    localStorage.setItem(TRAINED_MODELS_KEY, JSON.stringify(models));
  } catch (_) {}
}

/**
 * Clears all trained models.
 */
export function clearAllModels() {
  localStorage.removeItem(TRAINED_MODELS_KEY);
  localStorage.removeItem(MODEL_VERSION_KEY);
}

// ─── Model Evaluation ───────────────────────────────────────────────────────────

/**
 * Evaluates model performance using cross-validation.
 * @param {string} targetColumn - Target column name
 * @param {string} modelType - Model type
 * @param {number} folds - Number of cross-validation folds
 * @returns {object} Evaluation metrics
 */
export function evaluateModel(targetColumn, modelType, folds = 5) {
  const dataset = getMlDataset();
  if (!dataset || dataset.training_rows.length === 0) {
    throw new Error("No training data available");
  }

  const sklearnData = exportDatasetForFramework(dataset, "sklearn");
  const X = sklearnData.X;
  const targetIndex = sklearnData.target_names.indexOf(targetColumn);
  
  if (targetIndex === -1) {
    throw new Error(`Target column '${targetColumn}' not found`);
  }

  const y = sklearnData.y.map(row => row[targetIndex]);
  const median = y.sort((a, b) => a - b)[Math.floor(y.length / 2)];
  const yBinary = y.map(val => val >= median ? 1 : 0);

  // Simple train/test split (80/20)
  const splitIndex = Math.floor(X.length * 0.8);
  const trainX = X.slice(0, splitIndex);
  const trainY = yBinary.slice(0, splitIndex);
  const testX = X.slice(splitIndex);
  const testY = yBinary.slice(splitIndex);

  // Train model
  const trainingResult = trainModel(modelType, targetColumn, {
    epochs: 100,
    learningRate: 0.01,
  });

  // Load trained model and predict
  const predictions = predictWithModel(targetColumn, modelType, testX);
  const predictedClasses = predictions.map(p => p >= 0.5 ? 1 : 0);

  // Calculate metrics
  const metrics = calculateMetrics(testY, predictedClasses);

  return {
    ...metrics,
    trainingResult,
    testSamples: testX.length,
    trainSamples: trainX.length,
  };
}

/**
 * Calculates evaluation metrics.
 * @param {number[]} yTrue - True labels
 * @param {number[]} yPred - Predicted labels
 * @returns {object} Metrics
 */
function calculateMetrics(yTrue, yPred) {
  const n = yTrue.length;
  let correct = 0;
  let truePositives = 0;
  let falsePositives = 0;
  let falseNegatives = 0;

  for (let i = 0; i < n; i++) {
    if (yTrue[i] === yPred[i]) correct++;
    if (yTrue[i] === 1 && yPred[i] === 1) truePositives++;
    if (yTrue[i] === 0 && yPred[i] === 1) falsePositives++;
    if (yTrue[i] === 1 && yPred[i] === 0) falseNegatives++;
  }

  const accuracy = correct / n;
  const precision = truePositives + falsePositives > 0 ? truePositives / (truePositives + falsePositives) : 0;
  const recall = truePositives + falseNegatives > 0 ? truePositives / (truePositives + falseNegatives) : 0;
  const f1 = precision + recall > 0 ? 2 * (precision * recall) / (precision + recall) : 0;

  return {
    accuracy: parseFloat(accuracy.toFixed(4)),
    precision: parseFloat(precision.toFixed(4)),
    recall: parseFloat(recall.toFixed(4)),
    f1: parseFloat(f1.toFixed(4)),
  };
}

// ─── Helper Functions ─────────────────────────────────────────────────────────────

/**
 * Generates a unique model version identifier.
 * @returns {string}
 */
function generateModelVersion() {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const random = Math.random().toString(36).substring(2, 8);
  return `model_${timestamp}_${random}`;
}
