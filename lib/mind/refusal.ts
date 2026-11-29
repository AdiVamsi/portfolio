/* Written by scripts/train-refusal.ts. Weights follow the order of SIGNALS in engine.ts. */
export const THRESHOLD = 0.45;

export const REFUSAL = {
  bias: -5.4352,
  weights: [1.6631, 1.0756, 1.3767, 1.6057, 0.9846, -1.356, 1.4118, 2.0259, 0.9026, 0.5435, 1.8513],
};

/* Used while the embedding model is still loading */
export const REFUSAL_KEYWORDS = {
  bias: -4.6725,
  weights: [1.8039, 1.3512, 1.1564, 1.426, 0, 0, 0.6599, 2.4316, 0.5319, 0.5494, 1.7661],
};
