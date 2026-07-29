/**
 * 关系结构测评 V1.0 — 计分与判定引擎
 */

const DIMENSION_WEIGHTS = { EDN: 1.0, CN: 1.1, EN: 1.0, SN: 1.2 };

const ZONE_PROTOTYPES = {
  stable_monogamy: { EDN: 85, CN: 85, EN: 85, SN: 85 },
  structured_commitment: { EDN: 70, CN: 75, EN: 55, SN: 80 },
  open_flexible: { EDN: 78, CN: 60, EN: 25, SN: 78 },
  situationship: { EDN: 80, CN: 45, EN: 50, SN: 25 },
  casual: { EDN: 30, CN: 25, EN: 30, SN: 55 },
  autonomy: { EDN: 55, CN: 35, EN: 25, SN: 45 },
};

function reverseScore(raw) {
  return 6 - raw;
}

function toPercent(avgLikert) {
  return Math.round(((avgLikert - 1) / 4) * 100);
}

function computeDimensionScores(answers) {
  const sums = {};
  const counts = {};
  CORE_DIMENSIONS.concat(['SI']).forEach((d) => {
    sums[d] = 0;
    counts[d] = 0;
  });

  QUESTIONS.forEach((q) => {
    const raw = answers[q.id];
    if (raw == null) return;
    const scored = q.reverse ? reverseScore(raw) : raw;
    sums[q.dimension] += scored;
    counts[q.dimension]++;
  });

  const scores = {};
  CORE_DIMENSIONS.concat(['SI']).forEach((d) => {
    const avg = counts[d] > 0 ? sums[d] / counts[d] : 0;
    scores[d] = toPercent(avg);
  });

  return scores;
}

function computeTensionIndices(scores) {
  const { EDN, CN, EN, SN } = scores;
  const coreValues = [EDN, CN, EN, SN];
  const mean = coreValues.reduce((a, b) => a + b, 0) / 4;
  const stdDev = Math.sqrt(
    coreValues.reduce((a, b) => a + (b - mean) ** 2, 0) / 4
  );

  return {
    investment_structure_gap: Math.round(EDN - (CN + SN) / 2),
    exclusivity_commitment_gap: Math.round(EN - CN),
    commitment_exclusivity_gap: Math.round(CN - EN),
    definition_emotion_gap: Math.round(SN - EDN),
    consistency: Math.max(0, Math.round(100 - 1.6 * stdDev)),
  };
}

function prototypeDistance(scores, prototype) {
  let sum = 0;
  CORE_DIMENSIONS.forEach((d) => {
    const w = DIMENSION_WEIGHTS[d];
    sum += w * (scores[d] - prototype[d]) ** 2;
  });
  return Math.sqrt(sum);
}

function rankPrototypes(scores) {
  return Object.entries(ZONE_PROTOTYPES)
    .map(([zone, proto]) => ({ zone, distance: prototypeDistance(scores, proto) }))
    .sort((a, b) => a.distance - b.distance);
}

function applyPriorityRules(scores) {
  const { EDN, CN, EN, SN } = scores;

  // R1 暧昧风险区
  if (EDN >= 65 && SN < 45 && (CN < 60 || EDN - SN >= 25)) {
    return { zone: 'situationship', rule: 'R1' };
  }

  // R2 稳定单偶区
  const coreScores = [EDN, CN, EN, SN];
  if (coreScores.every((s) => s >= 65) && coreScores.filter((s) => s >= 70).length >= 3) {
    return { zone: 'stable_monogamy', rule: 'R2' };
  }

  // R3 开放／弹性承诺区
  if (EDN >= 60 && EN < 45 && SN >= 60 && CN >= 45) {
    return { zone: 'open_flexible', rule: 'R3' };
  }

  // R4 结构化承诺区
  if (CN >= 60 && SN >= 65 && EDN >= 50 && EN >= 35 && EN <= 69) {
    return { zone: 'structured_commitment', rule: 'R4' };
  }

  // R5 轻关系区
  if (EDN < 45 && CN < 45) {
    return {
      zone: 'casual',
      rule: 'R5',
      subtype: SN >= 55 ? 'clear_casual' : 'free_casual',
    };
  }

  // R6 自主探索区
  if (CN < 55 && EN < 55) {
    return { zone: 'autonomy', rule: 'R6' };
  }

  return null;
}

function detectQualityFlags(answers, durationMs) {
  const flags = [];
  const values = QUESTIONS.map((q) => answers[q.id]).filter((v) => v != null);

  if (durationMs > 0 && durationMs < 60000) flags.push('too_fast');

  let maxConsecutive = 1;
  let current = 1;
  for (let i = 1; i < values.length; i++) {
    if (values[i] === values[i - 1]) {
      current++;
      maxConsecutive = Math.max(maxConsecutive, current);
    } else {
      current = 1;
    }
  }
  if (maxConsecutive >= 20) flags.push('straight_lining');

  if (values.length > 1) {
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const std = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length);
    if (std < 0.25) flags.push('straight_lining');
  }

  const midCount = values.filter((v) => v === 3).length;
  if (midCount > 16) flags.push('excessive_midpoint');

  CORE_DIMENSIONS.forEach((dim) => {
    const dimQs = QUESTIONS.filter((q) => q.dimension === dim);
    const forward = dimQs.filter((q) => !q.reverse);
    const reverse = dimQs.filter((q) => q.reverse);
    if (forward.length && reverse.length) {
      const fAvg =
        forward.reduce((s, q) => s + (answers[q.id] || 0), 0) / forward.length;
      const rAvg =
        reverse.reduce((s, q) => s + reverseScore(answers[q.id] || 0), 0) / reverse.length;
      if (Math.abs(fAvg - rAvg) > 2) flags.push(`contradiction_${dim}`);
    }
  });

  return flags;
}

function calculateConfidence(primaryDist, secondaryDist, qualityFlags) {
  if (secondaryDist === 0) return 'high';
  const gapRatio = (secondaryDist - primaryDist) / secondaryDist;

  const severeFlags = qualityFlags.filter(
    (f) => f === 'too_fast' || f === 'straight_lining' || f === 'excessive_midpoint'
  );
  const contradictionCount = qualityFlags.filter((f) => f.startsWith('contradiction')).length;

  if (gapRatio >= 0.2 && severeFlags.length === 0 && contradictionCount === 0) return 'high';
  if (gapRatio >= 0.1 && severeFlags.length <= 1) return 'medium';
  return 'low';
}

function getRiLevel(riScore) {
  if (riScore >= 70) return 'high';
  if (riScore >= 45) return 'mid';
  return 'low';
}

function getConfidenceText(confidence, primaryName, secondaryName) {
  const templates = {
    high: `你的需求结构较清晰，当前明显更接近「${primaryName}」。`,
    medium: `你主要接近「${primaryName}」，同时带有「${secondaryName}」的倾向。`,
    low: `你的需求处于交界状态，建议把结果理解为「${primaryName}」与「${secondaryName}」之间的动态位置。`,
  };
  return templates[confidence];
}

function calculateScores(answers, durationMs = 0) {
  const scores = computeDimensionScores(answers);
  const indices = computeTensionIndices(scores);
  const qualityFlags = detectQualityFlags(answers, durationMs);

  const ruleResult = applyPriorityRules(scores);
  const ranked = rankPrototypes(scores);

  let primaryZone, secondaryZone, distancePrimary, distanceSecondary, matchedRule, subtype;

  if (ruleResult) {
    primaryZone = ruleResult.zone;
    matchedRule = ruleResult.rule;
    subtype = ruleResult.subtype || null;
    const primaryEntry = ranked.find((r) => r.zone === primaryZone);
    distancePrimary = primaryEntry ? primaryEntry.distance : ranked[0].distance;
    const secondaryEntry = ranked.find((r) => r.zone !== primaryZone);
    secondaryZone = secondaryEntry ? secondaryEntry.zone : ranked[1].zone;
    distanceSecondary = secondaryEntry ? secondaryEntry.distance : ranked[1].distance;
  } else {
    primaryZone = ranked[0].zone;
    secondaryZone = ranked[1].zone;
    distancePrimary = ranked[0].distance;
    distanceSecondary = ranked[1].distance;
    matchedRule = 'nearest';
  }

  const confidence = calculateConfidence(distancePrimary, distanceSecondary, qualityFlags);
  const riLevel = getRiLevel(scores.SI);

  return {
    scores,
    indices,
    zone: primaryZone,
    secondaryZone,
    confidence,
    riLevel,
    distancePrimary: Math.round(distancePrimary * 10) / 10,
    distanceSecondary: Math.round(distanceSecondary * 10) / 10,
    matchedRule,
    subtype,
    qualityFlags,
    needsSoftTone: qualityFlags.includes('excessive_midpoint'),
  };
}
