import type { StickerSoundKind } from '../lib/sfx.ts';

export interface TableSticker {
  id: string;
  emoji: string;
  label: string;
  sound: StickerSoundKind;
}

/** ملصقات الطاولة — إيموجي كبيرة مع صوت تعبيري لكل واحد. */
export const TABLE_STICKERS: TableSticker[] = [
  { id: 'st-laugh', emoji: '😂', label: 'ههههه', sound: 'laugh' },
  { id: 'st-sad', emoji: '😭', label: 'عيّطتني', sound: 'sad' },
  { id: 'st-wow', emoji: '😱', label: 'شو هيدا!', sound: 'wow' },
  { id: 'st-clap', emoji: '👏', label: 'برافو', sound: 'clap' },
  { id: 'st-mind', emoji: '🤯', label: 'انفجر عقلي', sound: 'mind' },
  { id: 'st-cool', emoji: '😎', label: 'ولا يهمني', sound: 'cool' },
  { id: 'st-party', emoji: '🥳', label: 'عيد ميلاد', sound: 'party' },
  { id: 'st-dead', emoji: '💀', label: 'خلصت', sound: 'dead' },
  { id: 'st-fire', emoji: '🔥', label: 'شو هالنار', sound: 'fire' },
  { id: 'st-king', emoji: '👑', label: 'الملك', sound: 'king' },
  { id: 'st-clown', emoji: '🤡', label: 'مهرّج', sound: 'clown' },
  { id: 'st-sleep', emoji: '😴', label: 'نعسان', sound: 'sleep' },
];
