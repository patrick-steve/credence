/**
 * Browser-side credit-scoring model.
 *
 * Loads the weights + scaler exported by tools/export_model_for_web.py,
 * runs the same MLP forward pass that the Python service runs, and
 * exposes the same score / probability outputs.
 *
 * Architecture: 8 -> 32 -> 16 -> 1 with ReLU; sigmoid at inference.
 */

import type { Application } from "@/lib/underwriting";

type Layer = {
  W: number[][];
  b: number[];
  activation: "relu" | null;
};

type ModelPayload = {
  version: string;
  epsilon: number;
  features: string[];
  scaler: { mean: number[]; scale: number[] };
  layers: Layer[];
};

let cached: ModelPayload | null = null;
let cachedPromise: Promise<ModelPayload> | null = null;

async function load(): Promise<ModelPayload> {
  if (cached) return cached;
  if (cachedPromise) return cachedPromise;
  cachedPromise = fetch("/credit_model.json", { cache: "force-cache" })
    .then((r) => {
      if (!r.ok) throw new Error(`credit_model.json: ${r.status}`);
      return r.json() as Promise<ModelPayload>;
    })
    .then((m) => {
      cached = m;
      return m;
    });
  return cachedPromise;
}

function relu(x: number): number {
  return x > 0 ? x : 0;
}

function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

function matVec(W: number[][], x: number[], b: number[]): number[] {
  // y[i] = sum_j W[i][j] * x[j] + b[i]
  const out: number[] = new Array(W.length);
  for (let i = 0; i < W.length; i++) {
    let s = b[i];
    const row = W[i];
    for (let j = 0; j < row.length; j++) {
      s += row[j] * x[j];
    }
    out[i] = s;
  }
  return out;
}

function standardize(x: number[], mean: number[], scale: number[]): number[] {
  const out = new Array(x.length);
  for (let i = 0; i < x.length; i++) {
    const s = scale[i] === 0 ? 1 : scale[i];
    out[i] = (x[i] - mean[i]) / s;
  }
  return out;
}

function applicationToFeatures(app: Application, featureOrder: string[]): number[] {
  const a = app as unknown as Record<string, number>;
  return featureOrder.map((f) => Number(a[f]));
}

function forward(model: ModelPayload, scaled: number[]): number {
  let x = scaled;
  for (const layer of model.layers) {
    x = matVec(layer.W, x, layer.b);
    if (layer.activation === "relu") {
      for (let i = 0; i < x.length; i++) x[i] = relu(x[i]);
    }
  }
  // Single-logit output
  return x[0];
}

export function scoreFromProb(prob: number): number {
  return Math.max(300, Math.min(850, Math.round(300 + (1 - prob) * 550)));
}

export type ScoreResult = {
  score: number;
  probDefault: number;
  modelVersion: string;
};

export async function scoreApplication(app: Application): Promise<ScoreResult> {
  const model = await load();
  const raw = applicationToFeatures(app, model.features);
  const scaled = standardize(raw, model.scaler.mean, model.scaler.scale);
  const logit = forward(model, scaled);
  const probDefault = sigmoid(logit);
  return {
    score: scoreFromProb(probDefault),
    probDefault,
    modelVersion: model.version,
  };
}

/**
 * Gradient × input attribution. Computes the gradient of the
 * default-probability output with respect to each standardized input,
 * then multiplies by the standardized input value. Sign-aware:
 * positive contribution = pushed the default probability UP (hurt
 * the borrower).
 */
export type Attribution = {
  feature: string;
  rawValue: number;
  contribution: number;
};

export async function attribute(app: Application): Promise<Attribution[]> {
  const model = await load();
  const raw = applicationToFeatures(app, model.features);
  const scaled = standardize(raw, model.scaler.mean, model.scaler.scale);

  // Forward pass — keep intermediate activations and the pre-activation
  // values for backprop through ReLU.
  const acts: number[][] = [scaled];
  const preActs: number[][] = [];
  let x = scaled;
  for (const layer of model.layers) {
    const z = matVec(layer.W, x, layer.b);
    preActs.push(z);
    const a = layer.activation === "relu" ? z.map(relu) : z.slice();
    acts.push(a);
    x = a;
  }
  const logit = x[0];
  const probDefault = sigmoid(logit);

  // Backprop. dProb/dlogit = sigmoid' = prob * (1 - prob).
  let grad: number[] = [probDefault * (1 - probDefault)];

  for (let li = model.layers.length - 1; li >= 0; li--) {
    const layer = model.layers[li];
    const z = preActs[li];

    // Apply activation derivative (ReLU) — except on the final logit.
    if (layer.activation === "relu") {
      for (let i = 0; i < grad.length; i++) {
        grad[i] *= z[i] > 0 ? 1 : 0;
      }
    }

    // Propagate through the linear layer: dL/dx[j] = sum_i grad[i] * W[i][j]
    const inDim = layer.W[0].length;
    const newGrad = new Array<number>(inDim).fill(0);
    for (let i = 0; i < layer.W.length; i++) {
      const row = layer.W[i];
      const gi = grad[i];
      for (let j = 0; j < inDim; j++) {
        newGrad[j] += gi * row[j];
      }
    }
    grad = newGrad;
  }

  // grad now has dProb/d(standardized input).
  // gradient × standardized_input is the per-feature contribution.
  const attribs: Attribution[] = model.features.map((f, i) => ({
    feature: f,
    rawValue: raw[i],
    contribution: grad[i] * scaled[i],
  }));
  // Sort: most-hurtful (positive contribution) first.
  attribs.sort((a, b) => b.contribution - a.contribution);
  return attribs;
}

export function topNegativeFactors(
  attribs: Attribution[],
  k: number = 4,
  minContribution: number = 1e-4,
): Attribution[] {
  return attribs.filter((a) => a.contribution > minContribution).slice(0, k);
}
