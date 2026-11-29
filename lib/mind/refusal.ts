/* Written by scripts/train-refusal.ts. Weights follow the order of SIGNALS in engine.ts. */
export const THRESHOLD = 0.45;

export const REFUSAL = {
  bias: -5.4603,
  weights: [1.7017, 1.0327, 1.3661, 1.6344, 0.9409, -1.3262, 1.4158, 2.0168, 0.8719, 0.4898, 1.9334],
};

/* Used while the embedding model is still loading */
export const REFUSAL_KEYWORDS = {
  bias: -4.7586,
  weights: [1.8748, 1.2789, 1.2122, 1.4184, 0, 0, 0.7691, 2.4049, 0.4661, 0.5196, 1.8427],
};
