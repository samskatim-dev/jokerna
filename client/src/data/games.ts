// كتالوج ألعاب جوكرنا — ألعاب عربية من كل البلاد.
// قاعدة صارمة: ما تنعرض لعبة "جاهزة" إلا إذا محرّكها واختباراتها وشاشتها مكتملين.
// المصادر لكل لعبة مكتوبة باختصار بحقل sources (مصادر عامة مقروءة فعلياً).

export type GameCategory = 'cards' | 'board' | 'traditional';

export type GameStatus = 'ready' | 'soon';

export type RegionId = 'levant' | 'gulf' | 'egypt' | 'iraq' | 'maghreb' | 'other';

export type CountryId =
  | 'syria'
  | 'lebanon'
  | 'palestine'
  | 'jordan'
  | 'iraq'
  | 'saudi'
  | 'kuwait'
  | 'uae'
  | 'qatar'
  | 'bahrain'
  | 'oman'
  | 'egypt'
  | 'morocco'
  | 'algeria'
  | 'tunisia'
  | 'libya'
  | 'sudan'
  | 'yemen';

export interface CountryInfo {
  id: CountryId;
  name: string;
  region: RegionId;
  flag: string;
}

export const COUNTRIES: CountryInfo[] = [
  { id: 'syria', name: 'سوريا', region: 'levant', flag: '🇸🇾' },
  { id: 'lebanon', name: 'لبنان', region: 'levant', flag: '🇱🇧' },
  { id: 'palestine', name: 'فلسطين', region: 'levant', flag: '🇵🇸' },
  { id: 'jordan', name: 'الأردن', region: 'levant', flag: '🇯🇴' },
  { id: 'iraq', name: 'العراق', region: 'iraq', flag: '🇮🇶' },
  { id: 'saudi', name: 'السعودية', region: 'gulf', flag: '🇸🇦' },
  { id: 'kuwait', name: 'الكويت', region: 'gulf', flag: '🇰🇼' },
  { id: 'uae', name: 'الإمارات', region: 'gulf', flag: '🇦🇪' },
  { id: 'qatar', name: 'قطر', region: 'gulf', flag: '🇶🇦' },
  { id: 'bahrain', name: 'البحرين', region: 'gulf', flag: '🇧🇭' },
  { id: 'oman', name: 'عُمان', region: 'gulf', flag: '🇴🇲' },
  { id: 'egypt', name: 'مصر', region: 'egypt', flag: '🇪🇬' },
  { id: 'morocco', name: 'المغرب', region: 'maghreb', flag: '🇲🇦' },
  { id: 'algeria', name: 'الجزائر', region: 'maghreb', flag: '🇩🇿' },
  { id: 'tunisia', name: 'تونس', region: 'maghreb', flag: '🇹🇳' },
  { id: 'libya', name: 'ليبيا', region: 'maghreb', flag: '🇱🇾' },
  { id: 'sudan', name: 'السودان', region: 'other', flag: '🇸🇩' },
  { id: 'yemen', name: 'اليمن', region: 'other', flag: '🇾🇪' },
];

export const COUNTRY_BY_ID: Record<CountryId, CountryInfo> = Object.fromEntries(
  COUNTRIES.map((c) => [c.id, c]),
) as Record<CountryId, CountryInfo>;

export const REGION_LABELS: Record<RegionId | 'all', string> = {
  all: 'كل البلاد',
  levant: 'الشام',
  gulf: 'الخليج',
  egypt: 'مصر',
  iraq: 'العراق',
  maghreb: 'المغرب العربي',
  other: 'بلاد أخرى',
};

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
  /** البلاد اللي بتنلعب فيها — اللعبة متاحة لأي لاعب مهما كان بلده. */
  countries: CountryId[];
  players: string;
  duration: string;
  difficulty: 'سهل' | 'متوسط' | 'صعب';
  seats: number;
  teams: boolean;
  art: string;
  accent: [string, string];
  rules: { title: string; text: string }[];
  variants?: GameVariantInfo[];
  sources?: string[];
  popularity: number;
  isNew?: boolean;
}

export const CATEGORY_LABELS: Record<GameCategory | 'all', string> = {
  all: 'الكل',
  cards: 'ورق',
  board: 'طاولة',
  traditional: 'تقليدية',
};

export const CATEGORIES: (GameCategory | 'all')[] = ['all', 'cards', 'board', 'traditional'];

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
    description: 'الطرنيب اللبناني/الشامي الكلاسيكي: مزايدة على عدد الأكلات، الحكم بيقلب الطاولة، والخصم بيستنى أول غلطة.',
    category: 'cards',
    status: 'ready',
    countries: ['syria', 'lebanon', 'jordan', 'palestine', 'iraq', 'saudi', 'kuwait', 'uae', 'qatar', 'egypt'],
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
    sources: ['قواعد الطرنيب المتعارف عليها (جواكر ومصادر عامة)'],
    popularity: 100,
  },
  {
    id: 'terks',
    name: 'تركس',
    nameEn: 'Trix (Trex)',
    tagline: '٤ ممالك · ٥ طلبات · شيخ الكبة مش رح يرحمك',
    description: 'أربع ممالك، وكل ملك بيختار ترتيب طلباته: شيخ الكبة، البنات، الديناري، اللطوش، وسباق التركس — ٢٠ جولة، وكل مملكة مجموعها صفر.',
    category: 'cards',
    status: 'ready',
    countries: ['syria', 'lebanon', 'jordan', 'palestine', 'iraq', 'kuwait', 'saudi'],
    players: '٤ لاعبين · فردي',
    duration: '١٥–٢٥ دقيقة',
    difficulty: 'صعب',
    seats: 4,
    teams: false,
    art: 'terks',
    accent: ['#4B2A7A', '#150B2B'],
    rules: [
      { title: 'الممالك', text: '٤ ممالك، لكل لاعب مملكة، وكل مملكة فيها ٥ طلبات بتنلعب مرة واحدة. صاحب المملكة بيوزّع وهو اللي بيبدأ أول أكلة. أول مالك هو اللي انوزع معه ٧♥ بأول توزيعة.' },
      { title: 'اللعب', text: 'بطلبات الأكلات: لازم تتبع اللون النازل إذا عندك منه، بلا حكم، وأعلى ورقة من اللون النازل بتاخد الأكلة.' },
      { title: 'شيخ الكبة', text: 'اللي بياخد شيخ الكبة (K♥) بيخسر ٧٥ نقطة، والطلب بيخلص فوراً. ممنوع تنزل كبة إذا عندك لون تاني.' },
      { title: 'البنات', text: 'كل بنت بياخدها لاعب = ٢٥− نقطة. الطلب بيخلص لما تنأخد البنات الأربعة.' },
      { title: 'الديناري', text: 'كل ورقة ديناري جايّة مع أكلة = ١٠− نقاط. الطلب بيخلص لما تنأخد الـ١٣ ديناري.' },
      { title: 'اللطوش', text: 'كل أكلة بتكسبها = ١٥− نقطة، وبتنلعب الـ١٣ أكلة كلها.' },
      { title: 'التركس', text: 'بلا أكلات: ابدأ بوليد (J) وبعدها كل ورقة لازم تكون واحد أعلى أو واحد أوطى من المكشوف بنفس اللون. اللي ما عنده ورقة قانونية بيقول «باص». أول واحد يخلّص = ٢٠٠+، والتاني ١٥٠+، والتالت ١٠٠+، والأخير ٥٠+.' },
      { title: 'الكون', text: 'إذا انطلب التركس ومع واحد أربع أونات (أو تلات أونات + ٣ من اللون الرابع) بتنعاد التوزيعة، والملك بيختار من جديد.' },
    ],
    variants: [
      { id: 'classic', name: 'تركس كلاسيكي (٤ ممالك)', note: '٢٠ جولة كاملة · بلا تدبيل · إعادة توزيع على الأونات' },
      { id: 'doubling', name: 'تركس بالتدبيل', note: 'حامل شيخ الكبة أو البنت بيقدر يدبّلهن قبل أول ورقة' },
      { id: 'quick', name: 'تركس سريع (مملكة وحدة)', note: '٥ طلبات بس — لعبة سريعة' },
      { id: 'loose', name: 'تركس مرن', note: 'الكبة تنزل بأي وقت وبلا إعادة توزيع على الأونات' },
    ],
    sources: ['Pagat — Trix (Trex) rules', 'Diwaniye / The Ludarium — Trix rules'],
    popularity: 88,
    isNew: true,
  },
  {
    id: 'tarneeb400',
    name: '٤٠٠ (أربعمية)',
    nameEn: '400 / Arba3miyeh',
    tagline: 'كل واحد ينادي عدد أكلاته — والشراكة بتتحاسب',
    description: 'من عيلة الطرنيب: ٤ لاعبين بفريقين و١٣ ورقة، بس بلا مزاد ولا تمرير — كل لاعب بيعلن مرة وحدة كم أكلة بياخد، والحكم ثابت طول المباراة.',
    category: 'cards',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب — القواعد الأساسية موثّقة، بس حساب النقاط بالتفصيل (طلبات ٩+ والشرط الأخير للفريق) بدها تثبيت قبل الكود.',
    countries: ['syria', 'lebanon', 'palestine', 'jordan', 'iraq'],
    players: '٤ لاعبين · ٢ ضد ٢',
    duration: '١٠–١٥ دقيقة',
    difficulty: 'متوسط',
    seats: 4,
    teams: true,
    art: 'tarneeb400',
    accent: ['#1F4A7A', '#08172A'],
    rules: [
      { title: 'التوزيع', text: '٤ لاعبين بفريقين، كل لاعب ١٣ ورقة من ٥٢.' },
      { title: 'النداء', text: 'من يمين الموزّع، كل لاعب بيعلن مرة وحدة عدد الأكلات اللي بياخده هو شخصياً (من ٢ لـ١٣) — بلا مزاد وبلا تمرير.' },
      { title: 'الحكم', text: 'الحكم ثابت طول المباراة (كثير طاولات بتلعبها بالكبة دائماً).' },
      { title: 'النقاط', text: 'كل واحد بيتحاسب على قدّ نداؤه: نجح بياخد نقاطه، وفشل بيرجع بنقاط سالبة. الفريق بيفوز لما واحد من الشريكين يوصل ٤١ والتاني فوق الصفر.' },
    ],
    variants: [
      { id: 'fixed-hearts', name: 'الحكم ثابت: كبة', note: 'الحكم الكبة طول المباراة — النسخة الشائعة' },
      { id: 'fixed-other', name: 'الحكم لون متفق عليه', note: 'الطاولة بتختار لون الحكم قبل ما تبدأ' },
    ],
    sources: ['Dananeer — Tarneeb 400 rules', 'Pagat — Forty-One (400)', 'Gambiter — 400 card game'],
    popularity: 74,
  },
  {
    id: 'leekha',
    name: 'ليخة',
    nameEn: 'Leekha',
    tagline: 'تمرير ٣ أوراق، تلييخ إجباري، والأقل نقاطاً يفوز',
    description: 'لعبة لبنانية/شامية بأربعة لاعبين بشراكة: تتهرّب من الكبة وبنت البستوني وعشرة الديناري، وأول ما توصل نقاط لاعب ١٠١ فريقه بيخسر.',
    category: 'cards',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب (تمرير ٣ أوراق + التلييخ الإجباري + حساب الشراكة).',
    countries: ['lebanon', 'syria', 'jordan', 'palestine'],
    players: '٤ لاعبين · ٢ ضد ٢',
    duration: '١٠–١٥ دقيقة',
    difficulty: 'متوسط',
    seats: 4,
    teams: true,
    art: 'leekha',
    accent: ['#7A2A3A', '#1C0810'],
    rules: [
      { title: 'التوزيع', text: '٤ لاعبين بفريقين (الشريك قبالك)، ١٣ ورقة لكل لاعب من ٥٢، واللعب عكس عقارب الساعة.' },
      { title: 'التمرير', text: 'قبل كل جولة كل لاعب بيختار ٣ أوراق ويمررها — مرة عاليمين ومرة عاليسار حسب الطاولة.' },
      { title: 'الأكل', text: 'لازم تتبع اللون النازل إذا عندك منه، وأعلى ورقة من اللون النازل بتاخد الأكلة. بلا حكم.' },
      { title: 'ورق الليخة', text: 'بنت البستوني (Q♠) = ١٣ نقطة · عشرة الديناري (10♦) = ١٠ نقاط · كل ورقة كبة = ١ نقطة (المجموع ٣٦ بالجولة).' },
      { title: 'التلييخ', text: 'إذا ما عندك من اللون النازل وعندك Q♠ أو 10♦ — لازم تلعب واحدة منهن (إذا عندك الاثنين بتختار).' },
      { title: 'النهاية', text: 'أول فريق يوصل لاعب من لاعبيه لـ١٠١ نقطة أو أكثر بيخسر، والفريق التاني بيفوز. (في طاولات بتلعب على ٥١ أو ١٥١).' },
    ],
    variants: [
      { id: 'target101', name: 'ليخة ١٠١', note: 'أول لاعب يوصل ١٠١ فريقه يخسر' },
      { id: 'target51', name: 'ليخة سريعة ٥١', note: 'جولات أقصر' },
      { id: 'target151', name: 'ليخة طويلة ١٥١', note: 'مباراة أطول' },
    ],
    sources: ['جواكر — قوانين ليخة', 'kayftal3ab — شرح لعبة ليخة', 'leekha.saad.se — rules'],
    popularity: 66,
  },
  {
    id: 'estimation',
    name: 'استيميشن',
    nameEn: 'Estimation',
    tagline: 'قل عدد أكلاتك بالظبط — لا أكتر ولا أقل',
    description: 'لعبة تقدير شامية-مصرية لكل لاعب لنفسه: ١٣ ورقة، مزاد بيحدد الحكم، وبعدها كل واحد بيقدّر عدد أكلاته — اللي يصيب بالعدد بالظبط بياخد نقاط.',
    category: 'cards',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب (المزاد + التقدير الدقيق + الكول/الويذ + ١٨ جولة).',
    countries: ['egypt', 'syria', 'lebanon', 'jordan', 'palestine', 'saudi', 'kuwait', 'uae'],
    players: '٤ لاعبين · فردي',
    duration: '٢٠–٣٠ دقيقة',
    difficulty: 'صعب',
    seats: 4,
    teams: false,
    art: 'estimation',
    accent: ['#0F4A5A', '#04181F'],
    rules: [
      { title: 'الورق', text: '٥٢ ورقة، ١٣ لكل لاعب، واللعب عكس عقارب الساعة. الآس أعلى ورقة.' },
      { title: 'المزاد', text: 'من يمين الموزّع، كل واحد بيعلن طلب (من ٤ لـ١٣ أكلة) مع لون الحكم أو «بلا حكم»، أو «داش» (وعد بلا أكلات)، أو باص.' },
      { title: 'الكول', text: 'صاحب أعلى طلب هو الكول: طلبه تقديره ولونه الحكم. إذا ما طلب حدا بتنعاد التوزيعة.' },
      { title: 'التقدير', text: 'بعد ما يتحدد الحكم، كل لاعب بيقول كم أكلة رح ياخد بالظبط — من صفر لـ١٣.' },
      { title: 'الحساب', text: 'اللي ياخد عدد أكلاته بالظبط بياخد نقاط (١٠ لكل أكلة عادةً)، واللي يزيد أو ينقص بيخسر نقاط.' },
      { title: 'المدة', text: 'المباراة عادةً ١٨ جولة (أو ٢٤ حسب الطاولة)، واللي عنده أعلى مجموع بعد آخر جولة بيفوز.' },
    ],
    variants: [
      { id: 'rounds18', name: 'استيميشن ١٨ جولة', note: 'النسخة الشائعة' },
      { id: 'rounds24', name: 'استيميشن ٢٤ جولة', note: 'مباراة أطول' },
    ],
    sources: ['الاتحاد المصري للبريدج — عن الاستميشن', 'ويكيبيديا العربية — إستيميشين'],
    popularity: 70,
  },
  {
    id: 'kout',
    name: 'كوت بو ستة',
    nameEn: 'Kout Bo Sitta',
    tagline: 'فريقين من ٣، جوكر وميكر، ومزايدة من باب لباون',
    description: 'لعبة كويتية/خليجية بفريقين (٣ ضد ٣): ٥٢ ورقة + الجوكر والميكر، ٩ أوراق لكل لاعب، ومزايدة من ٥ («باب») لـ٩ («باون»).',
    category: 'cards',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب (٦ لاعبين + الجوكر/الميكر + حساب الكوت ١٠١).',
    countries: ['kuwait', 'saudi', 'uae', 'qatar', 'bahrain', 'oman', 'iraq'],
    players: '٦ لاعبين · ٣ ضد ٣',
    duration: '١٥–٢٠ دقيقة',
    difficulty: 'متوسط',
    seats: 6,
    teams: true,
    art: 'kout',
    accent: ['#0E5A4A', '#04221B'],
    rules: [
      { title: 'الورق', text: '٥٢ ورقة + الجوكر الأحمر (الجيكر) والأسود (الميكر)، ٩ أوراق لكل لاعب، واللعب عكس عقارب الساعة.' },
      { title: 'ترتيب الأوراق', text: 'الجيكر أقوى ورقة، بعده آس الحكم، بعدين الميكر، بعدين باقي أوراق الحكم، وبعدين الألوان التانية.' },
      { title: 'المزايدة', text: 'من يمين الموزّع، كل واحد بيعلن عدد اللمات (الأكلات) من ٥ («باب») لـ٩ («باون») أو «طاف». إذا الكل طاف، آخر واحد ملزوم بـ٥.' },
      { title: 'اللعب', text: 'اللي فاز بالمزايدة بيعلن الحكم وبيرمي أول ورقة، ولازم تتبع اللون إذا عندك منه، وما عندك؟ تقدر ترمي حكم.' },
      { title: 'الحساب', text: 'اللي نفّذ طلبه بياخد عدد طلبه نقاط؛ وإذا فشل الخصم بياخد ضعف الطلب. أول فريق يوصل ١٠١ بيفوز.' },
    ],
    variants: [
      { id: 'kout6', name: 'كوت بو ستة', note: '٦ لاعبين · ٥٢ + ٢ جوكر · ٩ أوراق' },
      { id: 'kout4', name: 'كوت بو أربعة', note: '٤ لاعبين · ٣٦ ورقة · نفس المزايدة من ٥ لـ٩' },
    ],
    sources: ['جواكر — قوانين كوت بو ستة', 'Tonj — Kout Bo 4 rules', 'kayftal3ab — كوت بو ستة'],
    popularity: 72,
  },
  {
    id: 'baloot',
    name: 'بلوت',
    nameEn: 'Baloot',
    tagline: 'صن وحكم، مشاريع، وجو خليجي أصيل',
    description: 'بلوت بـ٤ لاعبين بفريقين: ٣٢ ورقة، ٨ أوراق لكل لاعب، والمشتري بيختار «صن» أو «حكم» مع المشاريع والأبناط.',
    category: 'cards',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب (صن/حكم + المشاريع + حساب النقاط الخليجي).',
    countries: ['saudi', 'kuwait', 'uae', 'qatar', 'bahrain', 'oman', 'iraq', 'jordan'],
    players: '٤ لاعبين · ٢ ضد ٢',
    duration: '١٠–١٥ دقيقة',
    difficulty: 'متوسط',
    seats: 4,
    teams: true,
    art: 'baloot',
    accent: ['#0F5A4A', '#04221B'],
    rules: [
      { title: 'التوزيع', text: '٤ لاعبين فريقين، ٣٢ ورقة (من ٧ للآس)، ٨ أوراق لكل لاعب.' },
      { title: 'الشراء', text: 'المزاد على «الشراء»: المشتري بيختار «صن» (الكبة/الديناري حكم) أو «حكم» (الباقي حكم) وبيعلن كم نقطة رح يجمع.' },
      { title: 'المشاريع', text: 'سلسلة (سلاسل) / ٥٠ / ١٠٠ / ٤٠٠ — تتسجّل قبل أول ورقة إذا كانت باليد.' },
      { title: 'النقاط', text: 'الأبناط والآصات والعشرات بتتحسب، والهدف ١٥٢ نقطة عادةً (أو ٧٥/٥٢ حسب الطاولة).' },
    ],
    variants: [
      { id: 'target152', name: 'بلوت ١٥٢', note: 'الهدف الأشهر' },
      { id: 'target75', name: 'بلوت ٧٥', note: 'مباراة أقصر' },
    ],
    sources: ['jawna — مقارنة ألعاب الورق', 'قواعد البلوت الخليجية المتعارف عليها'],
    popularity: 80,
  },
  {
    id: 'hand',
    name: 'هاند',
    nameEn: 'Hand (Rummy)',
    tagline: 'رامي خليجي برزمتين وجوكرات — اللي يخلّص أول بياخد أقل نقاط',
    description: 'من عيلة الرامي، شائعة بالسعودية والخليج: رزمتين + جوكرات، مجموعات وسلاسل، واللي يخلّص أوراقه أول بياخد نقاط سالبة.',
    category: 'cards',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب (السحب والنزول والكشط والنقاط).',
    countries: ['saudi', 'kuwait', 'uae', 'qatar', 'bahrain', 'oman', 'iraq', 'jordan'],
    players: '٢–٤ لاعبين · فردي',
    duration: '١٥–٢٥ دقيقة',
    difficulty: 'متوسط',
    seats: 4,
    teams: false,
    art: 'hand',
    accent: ['#1F5A7A', '#06202C'],
    rules: [
      { title: 'الورق', text: 'رزمتين كاملتين + جوكرات (١٠٦–١٠٨ ورقة). كل لاعب بياخد ١٣–١٤ ورقة والباقي رزمة سحب.' },
      { title: 'الدور', text: 'اسحب ورقة من رزمة السحب أو من الكشط، نزّل مجموعات/سلاسل إذا قدرت، وبعدين ارمي ورقة.' },
      { title: 'النزول', text: 'مجموعة = ٣–٤ أوراق بنفس الرقم من أنواع مختلفة. سلسلة = ٣+ أوراق متتالية بنفس النوع. الجوكر بيسدّ مكان أي ورقة.' },
      { title: 'النقاط', text: 'اللي يخلّص أوراقه أول بياخد صفر أو نقاط سالبة، والباقين بيعدّوا اللي بقي معهم. أقل مجموع بيفوز.' },
    ],
    variants: [
      { id: 'two-decks', name: 'هاند برزمتين + جوكرات', note: 'النسخة الخليجية الشائعة (١٠٦–١٠٨ ورقة)' },
    ],
    sources: ['Dananeer — قوانين الهاند', 'playwaraq — Hand rules', 'jawna — الهاند'],
    popularity: 78,
  },
  {
    id: 'omani61',
    name: 'عماني ٦١',
    nameEn: 'Omani 61',
    tagline: 'آص وسبعة «أوراق أموال» — وسلّموا أوراقكم الخارجية',
    description: 'لعبة عُمانية شعبية بفريقين: ٦ لاعبين (٣ ضد ٣)، ورقة مكشوفة تحدد الحكم، وأكل الأوراق المالية (الآص والسبعة).',
    category: 'cards',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب (٦ لاعبين + الورق الخارجي + الحكم المكشوف).',
    countries: ['oman', 'uae', 'saudi', 'yemen'],
    players: '٦ لاعبين · ٣ ضد ٣',
    duration: '١٠–١٥ دقيقة',
    difficulty: 'متوسط',
    seats: 6,
    teams: true,
    art: 'omani61',
    accent: ['#1A3F8F', '#081226'],
    rules: [
      { title: 'الورق', text: 'تُشال أوراق ٢ و٨ و٩ و١٠، وبيضل ٣٦ ورقة. الأوراق المشالة بتنقسم بين الفريقين (فريق أحمر وفريق أسود) وتُستخدم باحتساب النقاط.' },
      { title: 'الترتيب', text: 'من الأقوى للأضعف: آص، ٧، شيخ (K)، ولد (J)، بنت (Q)، ٦، ٥، ٤، ٣.' },
      { title: 'التوزيع', text: '٣ أوراق لكل لاعب، وشريك الموزّع بياخد ٤ وواحدة منهم بتنكشف لتحدد لون الحكم.' },
      { title: 'اللعب', text: 'اللي على يمين الموزّع بيبدأ، وأي ورقة بتنزل (مش شرط تتبع اللون). أعلى حكم (أو أعلى ورقة من نفس النوع إذا ما نزل حكم) بتاخد الجولة.' },
      { title: 'النقاط', text: 'أوراق الآص والسبعة «أوراق أموال»، وأوراق تانية بتحسب نقاط (الشيخ ٤، الولد ٣، البنت ٢…). أول فريق يوصل ٦١ بيفوز.' },
    ],
    sources: ['جواكر — قوانين عماني ٦١', 'jawna — عماني ٦١'],
    popularity: 52,
    isNew: true,
  },
  {
    id: 'tonj',
    name: 'طنج',
    nameEn: 'Tonj',
    tagline: 'رزمتين، اثنين ضد اثنين، و«طنج!» إذا كسر الخصم قاعدة',
    description: 'لعبة ورق لاثنين: كل لاعب عنده رزمة كاملة (٥٢) ومنازل وأساسات بالوسط — اللي يخلّص أوراقه أول بيفوز.',
    category: 'cards',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب (منازل/أساسات + نداء «طنج!»).',
    countries: ['lebanon', 'syria', 'egypt', 'jordan', 'palestine', 'iraq'],
    players: '٢ لاعبين',
    duration: '١٥–٢٥ دقيقة',
    difficulty: 'صعب',
    seats: 2,
    teams: false,
    art: 'tonj',
    accent: ['#4A2A6A', '#12081C'],
    rules: [
      { title: 'الورق', text: 'رزمتان كاملتان (١٠٤ أوراق) — ٥٢ لكل لاعب بلا جوكر.' },
      { title: 'الترتيب', text: 'كل لاعب بيرتّب ٤ «منازل» على يمينه (٤ أوراق لكل منزل) و١٣ ورقة على يساره، أولها مكشوف.' },
      { title: 'البناء', text: 'المنازل بتنزل تنازلياً وبعكس اللون، وأوراق الآس بتنفتح بالوسط وتبني عليها تصاعدياً من الآس للشيخ (K).' },
      { title: '«طنج!»', text: 'إذا كسر الخصم قاعدة بالبناء، بتحقّ لك تنادي «طنج!» وتنهي دوره.' },
      { title: 'الفوز', text: 'أول لاعب يخلّص كل أوراقه بيفوز.' },
    ],
    sources: ['جواكر — قوانين طنج', 'ويكيبيديا العربية — طنج (لعبة)', 'ranksarabia — طنج'],
    popularity: 54,
  },
  {
    id: 'shayeb',
    name: 'الشايب',
    nameEn: 'El Shayeb',
    tagline: 'ارمِ الأزواج — ولا تضلّ ماسك الشايب',
    description: 'لعبة مصرية بأربعة لاعبين: كل واحد يرمي الأزواج من يده، واللي يضلّ معه «شايب الكبة» بآخر الجولة بيخسر.',
    category: 'cards',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب (رمي الأزواج + دور السحب).',
    countries: ['egypt', 'sudan', 'yemen'],
    players: '٤ لاعبين · فردي',
    duration: '٥–١٠ دقايق',
    difficulty: 'سهل',
    seats: 4,
    teams: false,
    art: 'shayeb',
    accent: ['#8A3A1A', '#260E04'],
    rules: [
      { title: 'الورق', text: '٥٢ ورقة موزّعة على ٤ لاعبين (١٢–١٣ ورقة لكل واحد حسب الطاولة).' },
      { title: 'اللعب', text: 'كل لاعب بيرمي الأزواج المتشابهة من يده (٢، ٣، ٤…)، وبعدها الأدوار بتبدّل: كل واحد بيسحب ورقة من اللي قبله ويرمي زوج إذا صار.' },
      { title: 'الشايب', text: '«شايب الكبة» (K♥) هي الورقة الوحيدة اللي بلا زوج — اللي يضلّ معه بآخر الجولة بيخسر الجولة.' },
    ],
    sources: ['jawna — الشايب', 'kotshinah — قواعد الشايب'],
    popularity: 46,
  },
  {
    id: 'basra',
    name: 'باصرة',
    nameEn: 'Basra',
    tagline: 'لمّ ورق الأرض بورقتك — والتقط ١٠ مع ١١',
    description: 'لعبة مصرية سريعة بأوراق على الطاولة: كل واحد بيلمّ أوراق الأرض إما بنفس الرقم أو بمجموع يوصل ١١، واللمّة الكبيرة «باصرة».',
    category: 'cards',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب (أكل الأرض + الباصرة).',
    countries: ['egypt', 'sudan', 'libya', 'yemen', 'syria', 'lebanon', 'jordan', 'palestine'],
    players: '٢–٤ لاعبين',
    duration: '٥ دقائق',
    difficulty: 'سهل',
    seats: 4,
    teams: false,
    art: 'basra',
    accent: ['#5A2A1A', '#180A04'],
    rules: [
      { title: 'الورق', text: '٥٢ ورقة، ٤ أوراق لكل لاعب، و٤ أوراق مكشوفة على الأرض.' },
      { title: 'اللمّ', text: 'نزّل ورقة من نفس الرقم اللي على الأرض بتلمّها، أو اجمع أوراق الأرض مع ورقتك لتصير المجموع ١١ (٧+٤، ٨+٣، ٩+٢، ١٠+١).' },
      { title: 'الباصرة', text: 'لمّ كل أوراق الأرض بضربة وحدة (أو اللمّة الكبيرة) بتسمّى «باصرة» — واللي معه أوراق أكتر بيفوز.' },
    ],
    sources: ['kotshinah — قواعد البصرة', 'jawna — باصرة'],
    popularity: 58,
  },
  {
    id: 'konkan',
    name: 'كونكان',
    nameEn: 'Konkan',
    tagline: 'رامي بشرط «١٥١» ثقيل: أول نزول لازم يجمع ٥١ نقطة',
    description: 'كونكان من عيلة الرامي (بترجع لأصول لعبة الكنكان): رزمتين + جوكرين، ومجموعات وسلاسل، وأول نزول لازم يوصل ٥١ نقطة قبل ما تبدأ تزيد على الطاولة.',
    category: 'cards',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب (النزول ٥١ + الترقيع + إسقاط الجوكر).',
    countries: ['egypt', 'syria', 'lebanon', 'jordan', 'palestine', 'iraq', 'saudi', 'kuwait', 'uae'],
    players: '٢–٤ لاعبين',
    duration: '١٥–٢٥ دقيقة',
    difficulty: 'متوسط',
    seats: 4,
    teams: false,
    art: 'konkan',
    accent: ['#2A5A3A', '#08180E'],
    rules: [
      { title: 'الورق', text: 'رزمتان (١٠٤) + ٢ جوكر = ١٠٦ أوراق. كل لاعب ١٤ ورقة والفاتح ١٥ وبيبدأ بالرمي.' },
      { title: 'المجموعات', text: 'ست = ٣ أو ٤ أوراق بنفس الرقم ومن أنواع مختلفة. سكة = ٣+ أوراق متتالية من نفس النوع.' },
      { title: 'النزول', text: 'أول نزول لازم يكون بـ٥١ نقطة مرة وحدة (آس ١١، الوش ١٠، الباقي بقيمته). وبعدها بتقدر تزيد على أي مجموعة عالطاولة.' },
      { title: 'النقاط', text: 'اللي يخلّص أول بياخد صفر، والباقين بيعدّوا أوراقهم (الجوكر ٢٥، الآس ١١، الوش ١٠…). اللي يوصل ١٠١ بيطلع.' },
    ],
    variants: [
      { id: 'konkan-51', name: 'كونكان ٥١', note: 'النزول الأول ٥١ نقطة — النسخة الشائعة' },
      { id: 'konkan-death', name: 'كونكان بالموت', note: 'اللي يوصل ١٠١ بيطلع من اللعبة' },
    ],
    sources: ['Qahwa — Konkan rules', 'Hookah Royale — كيف تلعب الكونكان'],
    popularity: 50,
  },
  {
    id: 'ronda',
    name: 'روندة',
    nameEn: 'Ronda',
    tagline: 'التقط، سلسلة، و«ميسا» — حتى ٤١ نقطة',
    description: 'لعبة مغربية بالمجموعة الإسبانية (٤٠ ورقة): التقط الورقة اللي بنفس الرقم من الطاولة وكمل السلسلة الطالعة، مع علاوات «بواحد» و«ميسا» و«روندة».',
    category: 'cards',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب (المجموعة الإسبانية ٤٠ ورقة + السلاسل + العلاوات).',
    countries: ['morocco', 'algeria', 'tunisia', 'libya'],
    players: '٢–٤ لاعبين',
    duration: '١٠–١٥ دقيقة',
    difficulty: 'متوسط',
    seats: 4,
    teams: false,
    art: 'ronda',
    accent: ['#7A3A1A', '#220C04'],
    rules: [
      { title: 'الورق', text: '٤٠ ورقة إسبانية: ١–٧ ثم سوتا (١٠) وكابايو (١١) وراي (١٢) بأربعة ألوان (ذهب، كؤوس، سيوف، عصي) — بلا ٨ و٩.' },
      { title: 'التوزيع', text: '٣ أوراق لكل لاعب + ٤ أوراق مكشوفة على الطاولة، وتتوزّع ٣ مرات لين تخلص الأربعين.' },
      { title: 'الالتقاط', text: 'العب ورقة بنفس رقم ورقة على الطاولة → تلمّها مع كل الأوراق اللي بتكمل السلسلة الطالعة (٥، ٦، ٧، ١٠…).' },
      { title: 'العلاوات', text: '«بواحد» لَمّة ورقة الخصم الأخيرة = +١، «ميسا» تنظيف الطاولة كاملة = +١، «روندة» (زوج بيدك) = +١، «ترينغا» (ثلاثة) = +٥.' },
      { title: 'الفوز', text: 'اللي يجمع ٤١ نقطة أول بيفوز (أو ٢٥/٦١ حسب الطاولة).' },
    ],
    variants: [
      { id: 'ronda-41', name: 'روندة ٤١', note: 'الهدف الأشهر' },
      { id: 'ronda-61', name: 'روندة ٦١', note: 'مباراة أطول' },
    ],
    sources: ['جواكر — قوانين روندا', 'rasderb — كيف تلعب الرندة', 'Lmodire — Ronda rules'],
    popularity: 56,
  },
  {
    id: 'rami',
    name: 'رامي',
    nameEn: 'Rami',
    tagline: 'مجموعات وسلاسل — أول واحد يخلّص أوراقه',
    description: 'الاسم المغاربي لعيلة الرامي: تجمّع مجموعات وسلاسل وتنزّلها، واللي يخلّص أوراقه أول بيفوز. القواعد بتختلف بين البيوت والمدن.',
    category: 'cards',
    status: 'soon',
    pending: 'بدنا نثبّت نسخة محلية واضحة (عدد الرزم، النزول، النقاط) قبل ما نكتب المحرّك.',
    countries: ['morocco', 'algeria', 'tunisia', 'libya'],
    players: '٢–٤ لاعبين',
    duration: '١٥–٢٥ دقيقة',
    difficulty: 'متوسط',
    seats: 4,
    teams: false,
    art: 'rami',
    accent: ['#1A5A5A', '#041818'],
    rules: [
      { title: 'الفكرة', text: 'من عيلة الرامي: كل لاعب بيحاول يجمع مجموعات (نفس الرقم) أو سلاسل (متتالية بنفس النوع) وينزّلها على الطاولة.' },
      { title: 'الدور', text: 'اسحب ورقة، نزّل اللي تقدر عليه، وارمي ورقة. اللي يخلّص أوراقه أول بيفوز.' },
      { title: 'الطاولة', text: 'كل بيت إلو قواعده: رزمة أو رزمتين، جوكرات أو بلا، شرط نزول أول… منثبّت النسخة مع أول نسخة محرّك.' },
    ],
    sources: ['ويكيبيديا — رامي (لعبة ورق)'],
    popularity: 48,
  },
  {
    id: 'baloot-maghreb',
    name: 'بلوت محلي',
    nameEn: 'Local Baloot (Morocco)',
    tagline: 'اسم «بلوت» بالمغرب بينستخدم لأكتر من لعبة — بدنا نعرف أي نسخة',
    description: 'كلمة «بلوت» بالمغرب بتشير لنسخ محلية مختلفة من ألعاب الورق (ومش بالضرورة البلوت الخليجي). ما في نسخة موحّدة منشورة، فمنستنى منك تحدد أي نسخة بتحب.',
    category: 'cards',
    status: 'soon',
    pending: 'ما في قواعد موثّقة لنسخة موحّدة — بدنا وصف منك (عدد اللاعبين، الورق، الطلبات) قبل المحرّك.',
    countries: ['morocco'],
    players: 'حسب النسخة',
    duration: '١٠–١٥ دقيقة',
    difficulty: 'متوسط',
    seats: 4,
    teams: true,
    art: 'balootMaghreb',
    accent: ['#5A2A4A', '#1A0814'],
    rules: [{ title: 'الوضع', text: 'اللعبة لسا بلا قواعد موثّقة — رح تنكتب بعد ما تتحدد النسخة المحلية المطلوبة.' }],
    sources: ['ملاحظة المستخدم — بلوت محلي (المغرب)'],
    popularity: 38,
  },
  {
    id: 'tarneeb-gulf',
    name: 'طرنيب خليجي',
    nameEn: 'Gulf Tarneeb',
    tagline: 'طرنيب بجو خليجي — أهداف ومزايدات حسب الطاولة',
    description: 'نسخة الخليج من الطرنيب: نفس الهيكل (٤ لاعبين بفريقين، ١٣ ورقة، مزايدة وحكم)، بس الأهداف وأقل مزايدة وقاعدة فشل الطلب بتختلف بين البيوت.',
    category: 'cards',
    status: 'soon',
    pending: 'بدنا نتأكد من قواعد الطاولة الخليجية (أقل مزايدة، الهدف، حساب الفشل) قبل ما نضيف النمط.',
    countries: ['saudi', 'kuwait', 'uae', 'qatar', 'bahrain', 'oman'],
    players: '٤ لاعبين · ٢ ضد ٢',
    duration: '٥–١٠ دقايق',
    difficulty: 'متوسط',
    seats: 4,
    teams: true,
    art: 'tarneebGulf',
    accent: ['#2A4A1A', '#0C1804'],
    rules: [
      { title: 'الأساس', text: 'نفس الطرنيب: ١٣ ورقة، مزايدة على عدد الأكلات، اللي فاز بالمزايدة بيختار الحكم.' },
      { title: 'المحلي', text: 'اختلافات الطاولات الخليجية بالأهداف (٣٠/٤١…) وأقل مزايدة وطريقة حساب الفشل — منثبّتها لما توصلنا تفاصيل نسختك.' },
    ],
    sources: ['ملاحظة المستخدم — طرنيب خليجي'],
    popularity: 44,
  },
  {
    id: 'jackaroo',
    name: 'جاكارو',
    nameEn: 'Jackaroo',
    tagline: 'لوحة ٧٦ خانة، فريقين، والورقة بدل النرد',
    description: 'جاكارو بأربعة لاعبين بفريقين: لوحة ٧٦ خانة، ٤ كرات لكل فريق، وأوراق الحركة (تقدّم، رجوع، أكل، سدّ، طريق آمن).',
    category: 'board',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب (لوحة ٧٦ + أوراق الحركة + الأكل والسد).',
    countries: ['syria', 'lebanon', 'jordan', 'palestine', 'egypt', 'kuwait', 'saudi', 'uae', 'qatar'],
    players: '٤ لاعبين · ٢ ضد ٢',
    duration: '٢٠–٣٠ دقيقة',
    difficulty: 'متوسط',
    seats: 4,
    teams: true,
    art: 'jackaroo',
    accent: ['#6A2A1A', '#1A0A04'],
    rules: [
      { title: 'اللوحة', text: '٤ لاعبين بفريقين، لكل لاعب ٤ كرات (بيض/سود حسب الفريق)، واللوحة ٧٦ خانة.' },
      { title: 'الأوراق', text: 'الأوراق هي الحركة: تقدّم، رجوع، تبديل، أكل كرة الخصم، سدّ الطريق، وطريق آمن.' },
      { title: 'الفوز', text: 'أول فريق يوصل كل كراته للبيت بيفوز.' },
    ],
    sources: ['قواعد الجاكارو الشائعة (jawna/wanasplay)'],
    popularity: 60,
  },
  {
    id: 'tawla',
    name: 'طاولة زهر',
    nameEn: 'Tawla (Backgammon)',
    tagline: '١٥ حجر، ٢٤ نقطة، وزهرين',
    description: 'الطاولة (طاولة الزهر) لعبة النرد الكلاسيكية بكل البلاد العربية: ١٥ حجر لكل لاعب، ٢٤ نقطة، وزهرين بيحرّكوا الأحجار للبيت.',
    category: 'board',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب (النقاط الـ٢٤ + الأكل + البيت + الزهر).',
    countries: ['egypt', 'lebanon', 'syria', 'jordan', 'palestine', 'iraq', 'saudi', 'kuwait', 'uae', 'qatar', 'bahrain', 'oman', 'morocco', 'algeria', 'tunisia', 'libya', 'sudan', 'yemen'],
    players: '٢ لاعبين',
    duration: '١٥–٢٥ دقيقة',
    difficulty: 'متوسط',
    seats: 2,
    teams: false,
    art: 'tawla',
    accent: ['#3A2A1A', '#120C04'],
    rules: [
      { title: 'البداية', text: 'كل لاعب عنده ١٥ حجر على ٢٤ نقطة، وكل لاعب بيرمي زهرين (زهر) — أرقام الزهر بتحدد حركة الأحجار.' },
      { title: 'الحركة', text: 'بتنقل أحجارك باتجاه بيتك، والنقطة اللي فيها حجرين للخصم «مسدودة» وممنوع تنزل عليها.' },
      { title: 'الأكل', text: 'إذا نزلت على نقطة فيها حجر واحد للخصم بتاكله (بيروح على البار) ولازم الخصم يدخّله قبل ما يكمّل.' },
      { title: 'الفوز', text: 'أول لاعب يجمع أحجاره كلها ببيته ويطلّعها بيفوز — وإذا طلّع كل شي قبل ما يطلّع الخصم ولا حجر: «مرس».' },
    ],
    sources: ['قواعد الطاولة المتعارف عليها (Backgammon)'],
    popularity: 62,
  },
  {
    id: 'zahr',
    name: 'زهر (نرد)',
    nameEn: 'Dice games',
    tagline: 'الزهر = النرد — ألعاب حبات ونرد شعبية',
    description: '«الزهر» هو اسم النرد بمصر والشام، و«طاولة زهر» = الطاولة. وألعاب الزهر التانية (رمي الحبات، التخمين، ألعاب القهاوي) بتختلف من بلد لبلد.',
    category: 'traditional',
    status: 'soon',
    pending: 'بدنا تحدد أي لعبة زهر بالضبط (حبات؟ تخمين؟ لعبة قهاوي معيّنة؟) قبل المحرّك.',
    countries: ['egypt', 'syria', 'lebanon', 'jordan', 'palestine', 'iraq'],
    players: '٢+ لاعبين',
    duration: '٥–١٥ دقيقة',
    difficulty: 'سهل',
    seats: 2,
    teams: false,
    art: 'zahr',
    accent: ['#2A2A4A', '#0A0A18'],
    rules: [{ title: 'الوضع', text: 'اسم عام لألعاب النرد — رح تنضاف اللعبة المحددة بعد ما تختارها.' }],
    sources: ['ملاحظة المستخدم — زهر (مصر)'],
    popularity: 36,
  },
  {
    id: 'domino',
    name: 'دومينو',
    nameEn: 'Domino',
    tagline: '٢٨ حجر، ٧ لكل لاعب، وأول واحد يفرّغ حجره',
    description: 'الدومينو الكلاسيكي بكل البلاد العربية: ٢٨ حجر (٦/٦)، ٧ أحجار لكل لاعب، واللي يفرّغ أحجاره أول بيكسب الجولة.',
    category: 'board',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب (سلسلة الأحجار + الجولة + النقاط).',
    countries: ['egypt', 'syria', 'lebanon', 'jordan', 'palestine', 'iraq', 'saudi', 'kuwait', 'uae', 'qatar', 'bahrain', 'oman', 'morocco', 'algeria', 'tunisia', 'libya', 'sudan', 'yemen'],
    players: '٢–٤ لاعبين',
    duration: '١٠–٢٠ دقيقة',
    difficulty: 'سهل',
    seats: 4,
    teams: false,
    art: 'domino',
    accent: ['#1A1A2A', '#06060C'],
    rules: [
      { title: 'الأحجار', text: '٢٨ حجر (من ٠/٠ لـ٦/٦). ٢–٤ لاعبين، ٧ أحجار لكل لاعب (أو ٥ مع ٤ لاعبين حسب الطاولة).' },
      { title: 'اللعب', text: 'بتلعب حجر بنفس رقم طرف السلسلة المفتوح. إذا ما عندك بتسحب من الكومة.' },
      { title: 'الفوز', text: 'أول لاعب يفرّغ أحجاره بيكسب الجولة، والحساب بمجموع أحجار الخصوم.' },
    ],
    sources: ['قواعد الدومينو المتعارف عليها'],
    popularity: 64,
  },
  {
    id: 'dama',
    name: 'ضامة',
    nameEn: 'Dama (Checkers)',
    tagline: 'نطّ، خُد، وتاج البطولة',
    description: 'الضامة (الدّاما) على رقعة ٨×٨: ١٢ حجر لكل لاعب، النطّ فوق حجر الخصم بيأكله، واللي يوصل للصف الأخير بيصير «شايب/ملك».',
    category: 'board',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب (النطّ الإجباري + الشايب).',
    countries: ['syria', 'lebanon', 'jordan', 'palestine', 'egypt', 'iraq', 'saudi', 'kuwait', 'uae', 'morocco', 'algeria', 'tunisia', 'libya'],
    players: '٢ لاعبين',
    duration: '١٠–٢٠ دقيقة',
    difficulty: 'متوسط',
    seats: 2,
    teams: false,
    art: 'dama',
    accent: ['#5A3A1A', '#1C0F04'],
    rules: [
      { title: 'الرقعة', text: '٨×٨، ١٢ حجر لكل لاعب على المربعات الغامقة، والحركة قطريّة لقدّام مربع واحد.' },
      { title: 'الأكل', text: 'النزول فوق حجر الخصم (قطرياً خطوتين) بياكله، والأكل عادةً إجباري.' },
      { title: 'الشايب', text: 'اللي يوصل للصف الأخير بيصير «شايب» ويتحرّك بأي اتجاه. اللي يقضي على أحجار الخصم أو يسدّه بيفوز.' },
    ],
    sources: ['قواعد الضامة المتعارف عليها'],
    popularity: 42,
  },
  {
    id: 'chess',
    name: 'شطرنج',
    nameEn: 'Chess',
    tagline: '٦٤ مربّع، وملك واحد ما بيمهرب',
    description: 'الشطرنج الدولي على ٦٤ مربّع: كل لاعب ١٦ قطعة، والهدف «كش مات» على ملك الخصم.',
    category: 'board',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب (القوانين الكاملة + كش مات + التقبيب/التبييت).',
    countries: ['egypt', 'syria', 'lebanon', 'jordan', 'palestine', 'iraq', 'saudi', 'kuwait', 'uae', 'qatar', 'bahrain', 'oman', 'morocco', 'algeria', 'tunisia', 'libya', 'sudan', 'yemen'],
    players: '٢ لاعبين',
    duration: '٢٠–٦٠ دقيقة',
    difficulty: 'صعب',
    seats: 2,
    teams: false,
    art: 'chess',
    accent: ['#2A2A3A', '#0A0A12'],
    rules: [
      { title: 'القطع', text: 'كل لاعب ١٦ قطعة: ملك، وزير، رخّين، فيلتين، حصانين، و٨ بيادق.' },
      { title: 'الحركة', text: 'كل قطعة إلها حركتها: البيدق لقدّام (وبياكل قطرياً)، الحصان على شكل L، الفيل قطرياً، الرخّ مستقيماً، الوزير بالاتجاهين.' },
      { title: 'النهاية', text: 'اللي يعمل «كش مات» على ملك الخصم بيفوز، وإذا ما في إمكانية للفوز بتنتهي تعادل.' },
    ],
    sources: ['قواعد الشطرنج الدولية (FIDE)'],
    popularity: 60,
  },
  {
    id: 'mahibes',
    name: 'محيبس',
    nameEn: 'Mheibes',
    tagline: 'فريق يخبّي «المحبس» وفريق يخمّن — لعبة عراقية بلا ورق',
    description: 'لعبة عراقية شعبية بلا ورق ولا طاولة: فريق يخبّي «محبس» (خاتم) عند واحد من لاعبيه، والفريق التاني يخمّن مين ماسكه بإشارات و«محيبس!».',
    category: 'traditional',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب (أدوار الإخفاء والتخمين والإشارات).',
    countries: ['iraq'],
    players: '٤+ لاعبين · فريقين',
    duration: '٥–١٥ دقيقة',
    difficulty: 'متوسط',
    seats: 4,
    teams: true,
    art: 'mahibes',
    accent: ['#5A1A2A', '#18060A'],
    rules: [
      { title: 'الفكرة', text: 'لعبة عراقية تقليدية بلا ورق: فريق يخبّي «محبس» (خاتم) بين لاعبيه، والفريق الثاني يحاول يعرف مين ماسكه.' },
      { title: 'التخمين', text: 'فريق التخمين بيتفق على الإشارة وينادي «محيبس!» — وإذا صاب مين ماسك المحبس بيكسب الدور.' },
    ],
    sources: ['ملاحظة المستخدم — محيبس (العراق)'],
    popularity: 34,
  },
  {
    id: 'ludo',
    name: 'لودو',
    nameEn: 'Ludo',
    tagline: 'أربع كرات، زهر، وأول واحد يوصل للبيت',
    description: 'لودو (اللي بتشبه «الضامة الطايرة») على أربع أركان: كل لاعب عنده ٤ كرات وبيرمي الزهر ليطلّعهن ويوصّلهن للبيت.',
    category: 'board',
    status: 'soon',
    pending: 'المحرّك لسا ما انكتب.',
    countries: ['syria', 'lebanon', 'jordan', 'palestine', 'egypt', 'iraq', 'saudi', 'kuwait', 'uae'],
    players: '٢–٤ لاعبين',
    duration: '١٥–٢٥ دقيقة',
    difficulty: 'سهل',
    seats: 4,
    teams: false,
    art: 'ludo',
    accent: ['#2A4A6A', '#08121C'],
    rules: [{ title: 'الفكرة', text: '٤ كرات لكل لاعب، تطلّعهن بـ٦ وتوصّلهن للبيت — واللي يرمي على كرة الخصم بيرجّعها للبداية.' }],
    popularity: 40,
  },
  {
    id: 'billiards',
    name: 'بلياردو',
    nameEn: 'Billiards',
    tagline: 'كورة، عصا، وتركيز',
    description: 'بلياردو ٨ كرات على طاولة ٩×٤.٥ قدم: ١٥ كورة ملونة وبيضا، والهدف تنزّل كل كرات مجموعتك وبعدين الكورة ٨.',
    category: 'board',
    status: 'soon',
    pending: 'المحرّك ثلاثي الأبعاد لسا ما انبنى.',
    countries: ['egypt', 'syria', 'lebanon', 'jordan', 'palestine', 'iraq', 'saudi', 'kuwait', 'uae', 'morocco', 'tunisia'],
    players: '٢ لاعبين',
    duration: '١٥–٣٠ دقيقة',
    difficulty: 'متوسط',
    seats: 2,
    teams: false,
    art: 'billiards',
    accent: ['#0E5A2E', '#03170B'],
    rules: [{ title: 'الفكرة', text: 'بلياردو ٨ كرات: كل لاعب ينزّل كراته (كاملة أو مشطورة) وبعدين الكورة ٨.' }],
    popularity: 38,
  },
];

export function getGame(id: string): GameInfo | undefined {
  return GAMES.find((g) => g.id === id);
}

export const READY_GAMES = GAMES.filter((g) => g.status === 'ready');
export const POPULAR_GAMES = GAMES.slice().sort((a, b) => b.popularity - a.popularity);
export const NEW_GAMES = GAMES.filter((g) => g.isNew);

export function gamesForRegion(region: RegionId | 'all'): GameInfo[] {
  if (region === 'all') return GAMES;
  return GAMES.filter((g) => g.countries.some((c) => COUNTRY_BY_ID[c].region === region));
}

export function gamesForCountry(country: CountryId | 'all'): GameInfo[] {
  if (country === 'all') return GAMES;
  return GAMES.filter((g) => g.countries.includes(country));
}

export function countryNames(g: GameInfo, max = 3): string {
  const names = g.countries.map((c) => COUNTRY_BY_ID[c].name);
  if (names.length <= max) return names.join('، ');
  return `${names.slice(0, max).join('، ')} +${names.length - max}`;
}
