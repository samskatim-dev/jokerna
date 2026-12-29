import type { TarneebVariant } from './types.ts';

export const VARIANTS: Record<string, TarneebVariant> = {
  classic: {
    id: 'classic',
    nameAr: 'طرنيب ٤١ (الكلاسيكي)',
    nameEn: 'Classic 41',
    targetScore: 41,
    minBid: 7,
    allowNoTrump: false,
    mustTrumpWhenVoid: false,
    failScore: 'defendersAll',
    forcedDealerBid: true,
  },
  brisk: {
    id: 'brisk',
    nameAr: 'طرنيب سريع ٣١',
    nameEn: 'Brisk 31',
    targetScore: 31,
    minBid: 7,
    allowNoTrump: false,
    mustTrumpWhenVoid: false,
    failScore: 'defendersAll',
    forcedDealerBid: true,
  },
  long: {
    id: 'long',
    nameAr: 'طرنيب طويل ٦١',
    nameEn: 'Long 61',
    targetScore: 61,
    minBid: 7,
    allowNoTrump: false,
    mustTrumpWhenVoid: false,
    failScore: 'defendersAll',
    forcedDealerBid: true,
  },
  noTrump: {
    id: 'noTrump',
    nameAr: 'طرنيب بلا حكم',
    nameEn: 'No-trump allowed',
    targetScore: 41,
    minBid: 7,
    allowNoTrump: true,
    mustTrumpWhenVoid: false,
    failScore: 'defendersAll',
    forcedDealerBid: true,
  },
  strict: {
    id: 'strict',
    nameAr: 'طرنيب صارم (حكم إجباري + نقاط المدافع)',
    nameEn: 'Strict',
    targetScore: 41,
    minBid: 7,
    allowNoTrump: true,
    mustTrumpWhenVoid: true,
    failScore: 'defendersTricks',
    forcedDealerBid: true,
  },
};

export const DEFAULT_VARIANT_ID = 'classic';

export function getVariant(id: string): TarneebVariant {
  const v = VARIANTS[id];
  if (!v) throw new Error(`Unknown variant: ${id}`);
  return { ...v };
}

export function validateVariant(v: TarneebVariant): TarneebVariant {
  if (!Number.isInteger(v.targetScore) || v.targetScore < 13 || v.targetScore > 200) {
    throw new Error('targetScore must be an integer between 13 and 200');
  }
  if (!Number.isInteger(v.minBid) || v.minBid < 1 || v.minBid > 13) {
    throw new Error('minBid must be between 1 and 13');
  }
  return { ...v };
}
