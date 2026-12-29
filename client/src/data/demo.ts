// بيانات تجريبية للعرض فقط — كل شي هون موسوم demo وما بيجي من السيرفر.
// تتستبدل بـAPI الحسابات/الأصدقاء/المتجر أول ما تنربط الخدمة الخلفية.

export interface DemoFriend {
  id: string;
  name: string;
  handle: string;
  online: boolean;
  status: string;
  level: number;
  games: number;
}

export const DEMO_FRIENDS: DemoFriend[] = [
  { id: 'f1', name: 'فادي', handle: 'fadi.k', online: true, status: 'بغرفة طرنيب', level: 12, games: 340 },
  { id: 'f2', name: 'ليلى', handle: 'layla.m', online: true, status: 'باللوبي', level: 18, games: 512 },
  { id: 'f3', name: 'سامر', handle: 'samer.9', online: true, status: 'قاعد يلعب تركس', level: 9, games: 220 },
  { id: 'f4', name: 'رامي', handle: 'rami.dev', online: false, status: 'آخر ظهور قبل ساعة', level: 15, games: 401 },
  { id: 'f5', name: 'نور', handle: 'nour.h', online: false, status: 'آخر ظهور أمس', level: 7, games: 98 },
  { id: 'f6', name: 'كرم', handle: 'karam.z', online: true, status: 'متفرّج', level: 21, games: 690 },
];

export interface DemoClub {
  id: string;
  name: string;
  members: number;
  tag: string;
  color: [string, string];
  rank: number;
}

export const DEMO_CLUBS: DemoClub[] = [
  { id: 'c1', name: 'نادي بيروت للورق', members: 128, tag: 'بيروت', color: ['#173F8F', '#0A1428'], rank: 3 },
  { id: 'c2', name: 'شلة الشام', members: 86, tag: 'دمشق', color: ['#7A1F2B', '#2A0A12'], rank: 7 },
  { id: 'c3', name: 'ملوك الطاولة', members: 54, tag: 'عمان', color: ['#0F5A4A', '#04221B'], rank: 12 },
];

export interface DemoEvent {
  id: string;
  title: string;
  game: string;
  prize: string;
  startsAt: string;
  players: number;
  status: 'open' | 'soon' | 'live';
  accent: [string, string];
}

export const DEMO_EVENTS: DemoEvent[] = [
  { id: 'e1', title: 'بطولة الطرنيب الأسبوعية', game: 'طرنيب', prize: '٥٠٠ دينار ذهبي', startsAt: 'الجمعة ٩ مساءً', players: 64, status: 'open', accent: ['#7A1F2B', '#2A0A12'] },
  { id: 'e2', title: 'تحدي شيخ الكبة', game: 'تركس', prize: 'شارة «ملك الكبة»', startsAt: 'السبت ٨ مساءً', players: 32, status: 'soon', accent: ['#4B2A7A', '#150B2B'] },
  { id: 'e3', title: 'دوري النوادي', game: 'طرنيب', prize: 'كأس النادي', startsAt: 'الأحد ٧ مساءً', players: 128, status: 'open', accent: ['#173F8F', '#0A1428'] },
];

export interface DemoMission {
  id: string;
  title: string;
  progress: number;
  target: number;
  reward: number;
  claimed: boolean;
}

export const DEMO_MISSIONS: DemoMission[] = [
  { id: 'm1', title: 'العب ٣ جولات طرنيب', progress: 1, target: 3, reward: 30, claimed: false },
  { id: 'm2', title: 'افز بمزايدة ٩ أو أعلى', progress: 0, target: 1, reward: 50, claimed: false },
  { id: 'm3', title: 'ادعُ صديق لغرفة', progress: 0, target: 1, reward: 20, claimed: false },
];

export interface DemoLeaderRow {
  rank: number;
  name: string;
  level: number;
  points: number;
  wins: number;
}

export const DEMO_LEADERBOARD: DemoLeaderRow[] = [
  { rank: 1, name: 'كرم', level: 21, points: 4820, wins: 412 },
  { rank: 2, name: 'ليلى', level: 18, points: 4310, wins: 356 },
  { rank: 3, name: 'فادي', level: 12, points: 3980, wins: 301 },
  { rank: 4, name: 'رامي', level: 15, points: 3650, wins: 280 },
  { rank: 5, name: 'سامر', level: 9, points: 3120, wins: 214 },
  { rank: 6, name: 'نور', level: 7, points: 2440, wins: 156 },
];

export interface DemoShopItem {
  id: string;
  name: string;
  kind: 'theme' | 'emote' | 'title';
  price: number;
  desc: string;
  art: string;
}

export const DEMO_SHOP: DemoShopItem[] = [
  { id: 's1', name: 'طاولة «الليل الملكي»', kind: 'theme', price: 120, desc: 'جو مخمل كحلي وحواف ذهبية', art: '🌙' },
  { id: 's2', name: 'ملصق «شبكة»', kind: 'emote', price: 40, desc: 'ملصق سريع للدردشة داخل الطاولة', art: '🃏' },
  { id: 's3', name: 'لقب «ملك الكبة»', kind: 'title', price: 90, desc: 'لقب يظهر جنب اسمك عالطاولة', art: '👑' },
  { id: 's4', name: 'ظلال «زمرد»', kind: 'theme', price: 80, desc: 'طاولة خضرا بلمعة زمردية', art: '💚' },
];

export const DEMO_ACTIVITY: { id: string; text: string; time: string }[] = [
  { id: 'a1', text: 'فادي فاز بجولة طرنيب ٤١–٣٢', time: 'قبل ١٠ د' },
  { id: 'a2', text: 'ليلى أنشأت غرفة «سهرة الجمعة»', time: 'قبل ٢٥ د' },
  { id: 'a3', text: 'كرم وصل للمستوى ٢١', time: 'قبل ساعة' },
];

export const QUICK_CHAT: { id: string; text: string; glyph: string }[] = [
  { id: 'q1', text: 'أنت أسرع مني 😄', glyph: '😄' },
  { id: 'q2', text: 'عندك حكم؟', glyph: '♠' },
  { id: 'q3', text: 'ولا كلمة', glyph: '🤫' },
  { id: 'q4', text: 'شبكة!', glyph: '🕸️' },
  { id: 'q5', text: 'آخر ورقة', glyph: '🃏' },
  { id: 'q6', text: 'يلا نلعب جولة تانية', glyph: '🔁' },
];

export const BOT_NAMES = ['فادي', 'سامر', 'رامي', 'ليلى', 'كرم', 'نور'];
