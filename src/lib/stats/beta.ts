export type AbMetrics = {
  posteriorMeanA: number;
  posteriorMeanB: number;
  probabilityBBeatsA: number;
  expectedLossChoosingB: number;
  credibleIntervalA: [number, number];
  credibleIntervalB: [number, number];
};

export type AbInput = {
  visitorsA: number;
  conversionsA: number;
  visitorsB: number;
  conversionsB: number;
};

const SAMPLE_COUNT = 50_000;

function sampleStandardNormal(): number {
  // Box-Muller. Math.random() is uniform in [0, 1); guard against 0.
  let u = 0;
  while (u === 0) u = Math.random();
  const v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function sampleGamma(shape: number): number {
  // Marsaglia–Tsang for shape >= 1. Inputs in this app are always >= 1
  // because priors are Beta(1, 1) and counts are non-negative integers.
  const d = shape - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let z: number;
    let v: number;
    do {
      z = sampleStandardNormal();
      v = 1 + c * z;
    } while (v <= 0);
    v = v * v * v;
    const u = Math.random();
    if (u < 1 - 0.0331 * z * z * z * z) return d * v;
    if (Math.log(u) < 0.5 * z * z + d * (1 - v + Math.log(v))) return d * v;
  }
}

export function sampleBeta(alpha: number, beta: number): number {
  const x = sampleGamma(alpha);
  const y = sampleGamma(beta);
  return x / (x + y);
}

function quantile(sortedAsc: Float64Array, q: number): number {
  const idx = Math.min(
    sortedAsc.length - 1,
    Math.max(0, Math.floor(q * sortedAsc.length)),
  );
  return sortedAsc[idx];
}

export function computeBayesianAbMetrics(input: AbInput): AbMetrics {
  const alphaA = 1 + input.conversionsA;
  const betaA = 1 + input.visitorsA - input.conversionsA;
  const alphaB = 1 + input.conversionsB;
  const betaB = 1 + input.visitorsB - input.conversionsB;

  const samplesA = new Float64Array(SAMPLE_COUNT);
  const samplesB = new Float64Array(SAMPLE_COUNT);

  let bBeatsA = 0;
  let lossSum = 0;

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const a = sampleBeta(alphaA, betaA);
    const b = sampleBeta(alphaB, betaB);
    samplesA[i] = a;
    samplesB[i] = b;
    if (b > a) bBeatsA++;
    const loss = a - b;
    if (loss > 0) lossSum += loss;
  }

  const sortedA = samplesA.slice().sort();
  const sortedB = samplesB.slice().sort();

  return {
    posteriorMeanA: alphaA / (alphaA + betaA),
    posteriorMeanB: alphaB / (alphaB + betaB),
    probabilityBBeatsA: bBeatsA / SAMPLE_COUNT,
    expectedLossChoosingB: lossSum / SAMPLE_COUNT,
    credibleIntervalA: [quantile(sortedA, 0.025), quantile(sortedA, 0.975)],
    credibleIntervalB: [quantile(sortedB, 0.025), quantile(sortedB, 0.975)],
  };
}
