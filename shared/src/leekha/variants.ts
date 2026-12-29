import type { LeekhaVariant } from './types.ts';

/**
 * أنماط ليخة المتداولة — كلها بنفس القوانين وبس الهدف بيختلف (١٠١ الشائعة، ٥١ سريعة، ١٥١ طويلة).
 */
export const LEEKHA_VARIANTS: Record<string, LeekhaVariant> = {
  target101: {
    id: 'target101',
    nameAr: 'ليخة ١٠١',
    nameEn: 'Leekha 101',
    targetScore: 101,
    passCards: 3,
    passEnabled: true,
    alternatePass: true,
    fixedDirection: 'right',
    forcedTaleekh: true,
    rounds: null,
  },
  target51: {
    id: 'target51',
    nameAr: 'ليخة سريعة ٥١',
    nameEn: 'Quick Leekha 51',
    targetScore: 51,
    passCards: 3,
    passEnabled: true,
    alternatePass: true,
    fixedDirection: 'right',
    forcedTaleekh: true,
    rounds: null,
  },
  target151: {
    id: 'target151',
    nameAr: 'ليخة طويلة ١٥١',
    nameEn: 'Long Leekha 151',
    targetScore: 151,
    passCards: 3,
    passEnabled: true,
    alternatePass: true,
    fixedDirection: 'right',
    forcedTaleekh: true,
    rounds: null,
  },
};

export const DEFAULT_LEEKHA_VARIANT_ID = 'target101';

export function getLeekhaVariant(id: string): LeekhaVariant {
  const v = LEEKHA_VARIANTS[id];
  if (!v) throw new Error(`Unknown Leekha variant: ${id}`);
  return { ...v };
}

export function validateLeekhaVariant(v: LeekhaVariant): LeekhaVariant {
  if (!Number.isFinite(v.targetScore) || v.targetScore < 5) {
    throw new Error('targetScore must be a number >= 5');
  }
  if (v.passEnabled) {
    if (!Number.isInteger(v.passCards) || v.passCards < 1 || v.passCards > 13) {
      throw new Error('passCards must be an integer between 1 and 13');
    }
  }
  if (v.fixedDirection !== 'right' && v.fixedDirection !== 'left') {
    throw new Error("fixedDirection must be 'right' or 'left'");
  }
  if (v.rounds !== null && (!Number.isInteger(v.rounds) || v.rounds < 1)) {
    throw new Error('rounds must be a positive integer or null');
  }
  return { ...v };
}
