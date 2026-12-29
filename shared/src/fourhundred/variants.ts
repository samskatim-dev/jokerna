import type { FourHundredVariant } from './types.ts';

/**
 * جدول جواكر/٤٠٠ سكور — مجموع اللاعب أقل من ٣٠:
 * ٢→٢ · ٣→٣ · ٤→٤ · ٥→١٠ · ٦→١٢ · ٧→١٤ · ٨→١٦ · ٩→٢٧ · ١٠+→٤٠
 */
const JAWAKER_LOW: number[] = [0, 0, 2, 3, 4, 10, 12, 14, 16, 27, 40, 40, 40, 40];

/**
 * جدول جواكر/٤٠٠ سكور — مجموع اللاعب ٣٠ أو أكثر:
 * ٢→٢ · ٣→٣ · ٤→٤ · ٥→٥ · ٦→٦ · ٧→١٤ · ٨→١٦ · ٩→٢٧ · ١٠+→٤٠
 */
const JAWAKER_HIGH: number[] = [0, 0, 2, 3, 4, 5, 6, 14, 16, 27, 40, 40, 40, 40];

/**
 * جدول نسخة Pagat اللبنانية:
 * ٢→٢ · ٣→٣ · ٤→٤ · ٥→١٠ · ٦→١٢ · ٧→١٤ · ٨→١٦ · ٩→٢٧ · ١٠→٣٠ · ١١→٣٣ · ١٢→٣٦ (و١٣ = فوز/خسارة اللعبة)
 */
const PAGAT_LEBANESE: number[] = [0, 1, 2, 3, 4, 10, 12, 14, 16, 27, 30, 33, 36, 40];

export const FOUR_HUNDRED_VARIANTS: Record<string, FourHundredVariant> = {
  classic: {
    id: 'classic',
    nameAr: '٤٠٠ لبناني',
    nameEn: 'Lebanese 400',
    targetScore: 41,
    minBidBase: 2,
    maxBid: 13,
    singleMaxBid: true,
    risingMinBid: true,
    risingMinTotal: true,
    minTotalBase: 11,
    bid13WinsGame: false,
    scoreTableLow: JAWAKER_LOW,
    scoreTableHigh: JAWAKER_HIGH,
    rounds: null,
  },
  quick21: {
    id: 'quick21',
    nameAr: '٤٠٠ سريعة ٢١',
    nameEn: 'Quick 400 (21)',
    targetScore: 21,
    minBidBase: 2,
    maxBid: 13,
    singleMaxBid: true,
    risingMinBid: true,
    risingMinTotal: true,
    minTotalBase: 11,
    bid13WinsGame: false,
    scoreTableLow: JAWAKER_LOW,
    scoreTableHigh: JAWAKER_HIGH,
    rounds: null,
  },
  noRising: {
    id: 'noRising',
    nameAr: '٤٠٠ بلا شروط',
    nameEn: '400 Open Bidding',
    targetScore: 41,
    minBidBase: 2,
    maxBid: 13,
    singleMaxBid: true,
    risingMinBid: false,
    risingMinTotal: false,
    minTotalBase: 11,
    bid13WinsGame: false,
    scoreTableLow: JAWAKER_LOW,
    scoreTableHigh: JAWAKER_HIGH,
    rounds: null,
  },
  pagat13: {
    id: 'pagat13',
    nameAr: '٤٠٠ — طلب ١٣ يحسم اللعبة',
    nameEn: '400 — Bid 13 Decides',
    targetScore: 41,
    minBidBase: 2,
    maxBid: 13,
    singleMaxBid: true,
    risingMinBid: true,
    risingMinTotal: true,
    minTotalBase: 11,
    bid13WinsGame: true,
    scoreTableLow: PAGAT_LEBANESE,
    scoreTableHigh: PAGAT_LEBANESE,
    rounds: null,
  },
};

export const DEFAULT_FOUR_HUNDRED_VARIANT_ID = 'classic';

export function getFourHundredVariant(id: string): FourHundredVariant {
  const v = FOUR_HUNDRED_VARIANTS[id];
  if (!v) throw new Error(`Unknown 400 variant: ${id}`);
  return {
    ...v,
    scoreTableLow: v.scoreTableLow.slice(),
    scoreTableHigh: v.scoreTableHigh.slice(),
  };
}

function checkTable(table: number[], maxBid: number, label: string): void {
  if (!Array.isArray(table) || table.length < maxBid + 1) {
    throw new Error(`${label} must have an entry for every bid 0..${maxBid}`);
  }
  for (let i = 0; i <= maxBid; i++) {
    if (!Number.isFinite(table[i]) || table[i] < 0) {
      throw new Error(`${label}[${i}] must be a non-negative number`);
    }
  }
}

export function validateFourHundredVariant(v: FourHundredVariant): FourHundredVariant {
  if (!Number.isFinite(v.targetScore) || v.targetScore < 5) {
    throw new Error('targetScore must be a number >= 5');
  }
  if (!Number.isInteger(v.minBidBase) || v.minBidBase < 1 || v.minBidBase > 13) {
    throw new Error('minBidBase must be an integer between 1 and 13');
  }
  if (!Number.isInteger(v.maxBid) || v.maxBid < v.minBidBase || v.maxBid > 13) {
    throw new Error('maxBid must be an integer between minBidBase and 13');
  }
  if (!Number.isInteger(v.minTotalBase) || v.minTotalBase < 1 || v.minTotalBase > 4 * v.maxBid) {
    throw new Error('minTotalBase must be an integer between 1 and 4 * maxBid');
  }
  checkTable(v.scoreTableLow, v.maxBid, 'scoreTableLow');
  checkTable(v.scoreTableHigh, v.maxBid, 'scoreTableHigh');
  if (v.rounds !== null && (!Number.isInteger(v.rounds) || v.rounds < 1)) {
    throw new Error('rounds must be a positive integer or null');
  }
  return {
    ...v,
    scoreTableLow: v.scoreTableLow.slice(),
    scoreTableHigh: v.scoreTableHigh.slice(),
  };
}
