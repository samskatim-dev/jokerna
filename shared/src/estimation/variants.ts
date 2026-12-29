import type { EstimationVariant } from './types.ts';

/**
 * Variants of Estimation played across the region. Default (teams30) follows the
 * owner's spec: 4 players in two teams, first team to 30 points.
 */
export const ESTIMATION_VARIANTS: Record<string, EstimationVariant> = {
  teams30: {
    id: 'teams30',
    nameAr: 'استيميشن الفرق — ٣٠ نقطة',
    nameEn: 'Team Estimation to 30',
    teams: true,
    rounds: null,
    targetScore: 30,
    minBid: 4,
    allowNoTrump: true,
    allowDashCoul: true,
    forbidTotal13: true,
    risk: true,
    carryDouble: true,
    missPenalty: true,
    exactPlusTen: true,
    bonus: true,
  },
  rounds18: {
    id: 'rounds18',
    nameAr: 'استيميشن ١٨ جولة',
    nameEn: 'Estimation (18 deals)',
    teams: true,
    rounds: 18,
    targetScore: null,
    minBid: 4,
    allowNoTrump: true,
    allowDashCoul: true,
    forbidTotal13: true,
    risk: true,
    carryDouble: true,
    missPenalty: true,
    exactPlusTen: true,
    bonus: true,
  },
  rounds24: {
    id: 'rounds24',
    nameAr: 'استيميشن ٢٤ جولة',
    nameEn: 'Estimation (24 deals)',
    teams: true,
    rounds: 24,
    targetScore: null,
    minBid: 4,
    allowNoTrump: true,
    allowDashCoul: true,
    forbidTotal13: true,
    risk: true,
    carryDouble: true,
    missPenalty: true,
    exactPlusTen: true,
    bonus: true,
  },
  solo18: {
    id: 'solo18',
    nameAr: 'استيميشن فردي مصري (١٨ جولة)',
    nameEn: 'Egyptian individual Estimation (18 deals)',
    teams: false,
    rounds: 18,
    targetScore: null,
    minBid: 4,
    allowNoTrump: true,
    allowDashCoul: true,
    forbidTotal13: true,
    risk: true,
    carryDouble: true,
    missPenalty: true,
    exactPlusTen: true,
    bonus: true,
  },
  quick: {
    id: 'quick',
    nameAr: 'استيميشن سريع — ٣٠ نقطة',
    nameEn: 'Quick Estimation to 30',
    teams: true,
    rounds: null,
    targetScore: 30,
    minBid: 4,
    allowNoTrump: true,
    allowDashCoul: false,
    forbidTotal13: true,
    risk: false,
    carryDouble: false,
    missPenalty: true,
    exactPlusTen: true,
    bonus: true,
  },
};

export const DEFAULT_ESTIMATION_VARIANT_ID = 'teams30';

export function getEstimationVariant(id: string): EstimationVariant {
  const v = ESTIMATION_VARIANTS[id];
  if (!v) throw new Error(`Unknown Estimation variant: ${id}`);
  return { ...v };
}

export function validateEstimationVariant(v: EstimationVariant): EstimationVariant {
  if (!Number.isInteger(v.minBid) || v.minBid < 1 || v.minBid > 13) {
    throw new Error('minBid must be an integer between 1 and 13');
  }
  if (v.rounds === null && v.targetScore === null) {
    throw new Error('an Estimation variant needs rounds or a targetScore');
  }
  if (v.rounds !== null && (!Number.isInteger(v.rounds) || v.rounds < 1)) {
    throw new Error('rounds must be a positive integer or null');
  }
  if (v.targetScore !== null && (!Number.isFinite(v.targetScore) || v.targetScore <= 0)) {
    throw new Error('targetScore must be positive or null');
  }
  return { ...v };
}
