// كتالوج ألعاب جوكرنا — لا تُعرض لعبة "متاحة" إلا إذا محرّكها وشاشتها جاهزين فعلياً.

export type GameCategory = 'cards' | 'board' | 'mind';

export type GameStatus = 'ready' | 'soon';

export interface GameVariantInfo {
  id: string;
  name: string;
  note: string;
}

export interface GameInfo {
  id: string;
  name: string;
  nameEn: string;
  tagline: string;
  description: string;
  category: GameCategory;
  status: GameStatus;
  /** شو ناقص إذا اللعبة "قريباً" — يظهر بصراحة بصفحة اللعبة. */
  pending?: string;
  players: string;
  duration: string;
  difficulty: 'سهل' | 'متوسط' | 'صعب';
  seats: number;
  teams: boolean;
  art: 'tarneeb' | 'terks' | 'baloot' | 'tarneeb400' | 'leekha' | 'hand' | 'domino' | 'jackaroo' | 'ludo' | 'chess' | 'dama' | 'billiards';
  accent: [string, string];
  rules: { title: string; text: string }[];
  variants?: GameVariantInfo[];
  popularity: number;
  isNew?: boolean;
}

const TARNEEB_RULES = [
  { title: 'الفريقان', text: '٤ لاعبين: أنت وشريكك (قبالك) ضد خصمين. كل لاعب بياخد ١٣ ورقة من ٥٢.' },
  { title: 'المزايدة', text: 'من ٧ أكلات وطالع. كل مزايدة لازم تكون أعلى من اللي قبلها. آخر مزايدة هي اللي بتاخد الطلب.' },
  { title: 'الحكم', text: 'اللي فاز بالمزايدة بيختار لون الحكم، والحكم بيغلب كل الألوان التانية.' },
  { title: 'الأكلات', text: 'لازم تتبع اللون النازل إذا عندك منه. أعلى ورقة من اللون أو الحكم بتاخد الكبّوس.' },
  { title: 'النقاط', text: 'نجح الطلب؟ الفريق بياخد عدد الأكلات. فشل؟ الخصم بياخد ١٣ نقطة. أول فريق يوصل الهدف بيربح.' },
];

export const GAMES: GameInfo[] = [
  {
    id: 'tarneeb',
    name: 'طرنيب',
    nameEn: 'Tarneeb',
    tagline: 'فريقين، حكم واحد، ومزايدة ما بترحم',
    description: 'الطرنيب اللبناني الكلاسيكي: مزايدة على عدد الأكلات، الحكم بيقلب الطاولة، والخصم بيستنى أول غلطة.',
    category: 'cards',
    status: 'ready',
    players: '٤ لاعبين · ٢ ضد ٢',
    duration: '٥–١٠ دقايق',
    difficulty: 'متوسط',
    seats: 4,
    teams: true,
    art: 'tarneeb',
    accent: ['#7A1F2B', '#2A0A12'],
    rules: TARNEEB_RULES,
    variants: [
      { id: 'classic', name: 'طرنيب ٤١ (الكلاسيكي)', note: 'الهدف ٤١ نقطة، فشل الطلب = ١٣ نقطة للخصم' },
      { id: 'brisk', name: 'طرنيب سريع ٣١', note: 'جولات أسرع، الهدف ٣١' },
      { id: 'long', name: 'طرنيب طويل ٦١', note: 'مباراة أطول، الهدف ٦١' },
      { id: 'noTrump', name: 'طرنيب بلا حكم', note: 'بيسمح للحكم يختار «بلا حكم»' },
      { id: 'strict', name: 'طرنيب صارم', note: 'حكم إجباري إذا خلص اللون + نقاط المدافع بأكلاته' },
    ],
    popularity: 100,
  },
  {
    id: 'terks',
    name: 'تركس',
    nameEn: 'Trix',
    tagline: '٤ ممالك · ٥ طلبات · شيخ الكبة مش رح يرحمك',
    description: 'أربع ممالك، وكل ملك بيختار ترتيب طلباته: شيخ الكبة، البنات، الديناري، اللطوش، وسباق التركس.',
    category: 'cards',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب — التركس الجاي مباشرةً بعد إعادة تصميم الواجهة.',
    players: '٤ لاعبين',
    duration: '٢٠–٣٠ دقيقة',
    difficulty: 'صعب',
    seats: 4,
    teams: false,
    art: 'terks',
    accent: ['#4B2A7A', '#150B2B'],
    rules: [
      { title: 'الممالك', text: '٤ ممالك، لكل لاعب مملكة، وكل مملكة فيها ٥ طلبات بتنلعب مرة واحدة.' },
      { title: 'شيخ الكبة', text: 'اللي بياخد شيخ الكبة (K♥) بيخسر ٧٥ نقطة.' },
      { title: 'البنات', text: 'كل بنت بياخدها لاعب = ٢٥− نقطة.' },
      { title: 'الديناري', text: 'كل ورقة ديناري جايّة مع لفّة = ١٠− نقاط.' },
      { title: 'اللطوش', text: 'كل لفّة بتكسبها = ١٥− نقطة.' },
      { title: 'التركس', text: 'بلاش لفّات: رتّب أوراقك من الولد وطلّع منك أول = ٢٠٠+ نقطة، والتاني ١٥٠+، والتالت ١٠٠+، والأخير ٥٠+.' },
    ],
    popularity: 88,
  },
  {
    id: 'baloot',
    name: 'بلوت',
    nameEn: 'Baloot',
    tagline: 'صن وحكم، مشاريع، وجو خليجي أصيل',
    description: 'بلوت بـ٤ لاعبين، فريقين، طلبات صن وحكم، ومشاريع بتتسجّل قبل أول ورقة.',
    category: 'cards',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب (صن/حكم + المشاريع + حساب النقاط الخليجي).',
    players: '٤ لاعبين · ٢ ضد ٢',
    duration: '١٠–١٥ دقيقة',
    difficulty: 'متوسط',
    seats: 4,
    teams: true,
    art: 'baloot',
    accent: ['#0F5A4A', '#04221B'],
    rules: [
      { title: 'التوزيع', text: '٤ لاعبين فريقين، ٧ أوراق لكل لاعب في مرحلة التوزيع الأولى.' },
      { title: 'الطلب', text: 'صن (سيف/قلب) أو حكم (بقية الألوان) — الطلب بيحدد الحكم وترتيب الأوراق.' },
      { title: 'المشاريع', text: 'سلسلة (سلاسل) / ٥٠ / ١٠٠ / ٤٠٠ تتسجّل قبل أول ورقة.' },
      { title: 'النقاط', text: 'الهدف حسب اتفاق الطاولة: ٥٢، ٧٥ أو ١٥٢.' },
    ],
    popularity: 80,
  },
  {
    id: 'tarneeb400',
    name: 'طرنيب ٤٠٠',
    nameEn: 'Tarneeb 400',
    tagline: 'المزايدة عالدايمن، والحكم مو بس لون',
    description: 'نسخة طرنيب عالية الرهان: المزايد على «طلبات» خاصة، والحكم بيتحدد أكثر من شكل.',
    category: 'cards',
    status: 'soon',
    pending: 'قوانين ٤٠٠ تحتاج توثيق ومحرّك خاص فيه.',
    players: '٤ لاعبين · ٢ ضد ٢',
    duration: '١٥–٢٥ دقيقة',
    difficulty: 'صعب',
    seats: 4,
    teams: true,
    art: 'tarneeb400',
    accent: ['#7A4A10', '#2A1404'],
    rules: [{ title: 'قريباً', text: 'رح ينكتب المحرّك بعد التركس والبلوت.' }],
    popularity: 62,
  },
  {
    id: 'leekha',
    name: 'ليخة',
    nameEn: 'Leekha',
    tagline: 'أكلات، مزايدة، وشوية حظ',
    description: 'لعبة ورق شامية سريعة الإيقاع على ٤ لاعبين.',
    category: 'cards',
    status: 'soon',
    pending: 'المحرّك والقوانين لسا موثّقين.',
    players: '٤ لاعبين',
    duration: '١٠ دقايق',
    difficulty: 'سهل',
    seats: 4,
    teams: true,
    art: 'leekha',
    accent: ['#1F4A7A', '#08172A'],
    rules: [{ title: 'قريباً', text: 'رح تنضاف بعد الألعاب الأساسية.' }],
    popularity: 50,
  },
  {
    id: 'hand',
    name: 'هاند',
    nameEn: 'Hand',
    tagline: '٤ لاعبين، طلب واحد، وشد أعصاب',
    description: 'الهاند الشامي: كل لاعب بيحاول يخلّص ورقته أول ويجمع أقل عقوبات.',
    category: 'cards',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب.',
    players: '٤ لاعبين',
    duration: '١٠ دقايق',
    difficulty: 'متوسط',
    seats: 4,
    teams: false,
    art: 'hand',
    accent: ['#0E3E3E', '#031414'],
    rules: [{ title: 'قريباً', text: 'رح ينكتب المحرّك بمرحلة الألعاب.' }],
    popularity: 55,
  },
  {
    id: 'domino',
    name: 'دومينو',
    nameEn: 'Dominoes',
    tagline: '٢٨ حجرة، وواحد بيسدّ اللعبة',
    description: 'دومينو ٤ لاعبين (فردي أو شراكة) مع حساب النقاط.',
    category: 'board',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب.',
    players: '٢–٤ لاعبين',
    duration: '١٠ دقايق',
    difficulty: 'سهل',
    seats: 4,
    teams: false,
    art: 'domino',
    accent: ['#3B3F5C', '#12141F'],
    rules: [{ title: 'قريباً', text: 'رح ينكتب المحرّك بمرحلة الألعاب.' }],
    popularity: 58,
  },
  {
    id: 'jackaroo',
    name: 'جاكارو',
    nameEn: 'Jackaroo',
    tagline: '٤ بيادق، كروت، وأربع خانات في كل بيت',
    description: 'الجاكارو الكلاسيكي ٢ ضد ٢ أو ٤ لاعبين فردي.',
    category: 'board',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب.',
    players: '٢–٤ لاعبين',
    duration: '٢٠–٣٠ دقيقة',
    difficulty: 'متوسط',
    seats: 4,
    teams: true,
    art: 'jackaroo',
    accent: ['#6B1F5A', '#240720'],
    rules: [{ title: 'قريباً', text: 'رح ينكتب المحرّك بمرحلة الألعاب.' }],
    popularity: 52,
  },
  {
    id: 'ludo',
    name: 'لودو',
    nameEn: 'Ludo',
    tagline: 'زهر، بيادق، وكمين للخصم',
    description: 'لودو ٤ لاعبين مع الزهر والحجر والطرد.',
    category: 'board',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب.',
    players: '٢–٤ لاعبين',
    duration: '١٥–٢٠ دقيقة',
    difficulty: 'سهل',
    seats: 4,
    teams: false,
    art: 'ludo',
    accent: ['#1F5A7A', '#06202C'],
    rules: [{ title: 'قريباً', text: 'رح ينكتب المحرّك بمرحلة الألعاب.' }],
    popularity: 60,
  },
  {
    id: 'chess',
    name: 'شطرنج',
    nameEn: 'Chess',
    tagline: '٦٤ مربع، وعقل واحد ضد التاني',
    description: 'شطرنج ١ ضد ١ مع مؤقات وأنماط.',
    category: 'mind',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب.',
    players: '٢ لاعبين',
    duration: '١٠–٣٠ دقيقة',
    difficulty: 'صعب',
    seats: 2,
    teams: false,
    art: 'chess',
    accent: ['#2E3A4A', '#0B0F14'],
    rules: [{ title: 'قريباً', text: 'رح ينكتب المحرّك بمرحلة الألعاب.' }],
    popularity: 48,
  },
  {
    id: 'dama',
    name: 'ضامة',
    nameEn: 'Checkers',
    tagline: 'نطّ، خُد، وتاج البطولة',
    description: 'ضامة ٨×٨ على ٢ لاعبين.',
    category: 'mind',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب.',
    players: '٢ لاعبين',
    duration: '١٠ دقايق',
    difficulty: 'متوسط',
    seats: 2,
    teams: false,
    art: 'dama',
    accent: ['#5A3A1A', '#1C0F04'],
    rules: [{ title: 'قريباً', text: 'رح ينكتب المحرّك بمرحلة الألعاب.' }],
    popularity: 44,
  },
  {
    id: 'billiards',
    name: 'بلياردو',
    nameEn: 'Billiards',
    tagline: 'كورة، عصا، وتركيز',
    description: 'بلياردو ٨ كرات على ٢ لاعبين.',
    category: 'mind',
    status: 'soon',
    pending: 'المحرّك ثلاثي الأبعاد لسا ما انبنى.',
    players: '٢ لاعبين',
    duration: '١٠ دقايق',
    difficulty: 'متوسط',
    seats: 2,
    teams: false,
    art: 'billiards',
    accent: ['#0E5A2E', '#03170B'],
    rules: [{ title: 'قريباً', text: 'رح ينكتب المحرّك بمرحلة الألعاب.' }],
    popularity: 40,
  },
];

export const CATEGORY_LABELS: Record<GameCategory | 'all', string> = {
  all: 'الكل',
  cards: 'ورق',
  board: 'طاولة',
  mind: 'ذكاء',
};

export function getGame(id: string): GameInfo | undefined {
  return GAMES.find((g) => g.id === id);
}

export const READY_GAMES = GAMES.filter((g) => g.status === 'ready');
export const POPULAR_GAMES = GAMES.slice().sort((a, b) => b.popularity - a.popularity);
export const NEW_GAMES = GAMES.filter((g) => g.isNew || g.id === 'terks' || g.id === 'baloot');
