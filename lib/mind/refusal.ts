/* Written by scripts/train-refusal.ts. Weights follow the order of SIGNALS in engine.ts. */
export const THRESHOLD = 0.45;

export const REFUSAL = {
  bias: -5.3038,
  weights: [1.742, 1.0524, 1.4248, 1.5323, 0.9488, -1.7924, 1.358, 1.904, 0.9571, 0.5091, 1.8776],
};

/* Used while the embedding model is still loading */
export const REFUSAL_KEYWORDS = {
  bias: -4.8547,
  weights: [1.99, 1.1875, 1.403, 1.4304, 0, 0, 0.4211, 2.5065, 0.5323, 0.6339, 1.8629],
};
