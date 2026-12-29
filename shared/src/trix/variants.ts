import type { TrixVariant } from './types.ts';

export const TRIX_VARIANTS: Record<string, TrixVariant> = {
  classic: {
    id: 'classic',
    nameAr: 'تركس كلاسيكي (٤ ممالك)',
    nameEn: 'Classic Trix',
    kingdoms: 4,
    doubling: false,
    heartsLeadRestricted: true,
    redealTwos: true,
    firstKing: 'sevenOfHearts',
  },
  doubling: {
    id: 'doubling',
    nameAr: 'تركس بالتدبيل',
    nameEn: 'Trix with doubling',
    kingdoms: 4,
    doubling: true,
    heartsLeadRestricted: true,
    redealTwos: true,
    firstKing: 'sevenOfHearts',
  },
  quick: {
    id: 'quick',
    nameAr: 'تركس سريع (مملكة وحدة)',
    nameEn: 'Quick Trix (one kingdom)',
    kingdoms: 1,
    doubling: false,
    heartsLeadRestricted: true,
    redealTwos: true,
    firstKing: 'sevenOfHearts',
  },
  loose: {
    id: 'loose',
    nameAr: 'تركس مرن (كبة حرة)',
    nameEn: 'Loose Trix',
    kingdoms: 4,
    doubling: false,
    heartsLeadRestricted: false,
    redealTwos: false,
    firstKing: 'seatZero',
  },
};

export const DEFAULT_TRIX_VARIANT_ID = 'classic';

export function getTrixVariant(id: string): TrixVariant {
  const v = TRIX_VARIANTS[id];
  if (!v) throw new Error(`Unknown Trix variant: ${id}`);
  return { ...v };
}

export function validateTrixVariant(v: TrixVariant): TrixVariant {
  if (!Number.isInteger(v.kingdoms) || v.kingdoms < 1 || v.kingdoms > 4) {
    throw new Error('kingdoms must be an integer between 1 and 4');
  }
  return { ...v };
}
