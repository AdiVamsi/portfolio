/* Written by scripts/train-refusal.ts. Weights follow the order of SIGNALS in engine.ts. */
export const THRESHOLD = 0.45;

export const REFUSAL = {
  bias: -5.3816,
  weights: [1.6494, 1.0336, 1.3583, 1.6244, 0.9616, -1.3831, 1.447, 2.0001, 0.9208, 0.5412, 1.8393],
};

/* Used while the embedding model is still loading */
export const REFUSAL_KEYWORDS = {
  bias: -4.639,
  weights: [1.7858, 1.2796, 1.1598, 1.4301, 0, 0, 0.7244, 2.4055, 0.5617, 0.5422, 1.7445],
};
