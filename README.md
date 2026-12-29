# JOKERNA | جوكرنا

منصة ألعاب ورق وطاولة عربية متعددة اللاعبين. المرحلة الأولى: **محرّك الطرنيب** (قواعد كاملة + اختبارات)، **واجهة ويب PWA عربية RTL** (React + TypeScript + Vite)، **سيرفر Colyseus + Express**، ومخطّط **PostgreSQL / Prisma**.

> **المعاينة الحيّة (فرونت):** https://samskatim-dev.github.io/jokerna/
> **فحص الصحّة الثابت:** https://samskatim-dev.github.io/jokerna/health.json

---

## الخلاصة بصراحة (ما بيشتغل بدون سيرفر)

| الجزء | الحالة الآن | يحتاج سيرفر؟ |
|---|---|---|
| اللعب ضد ٣ بوتات (طرنيب كامل: توزيع، مزايدة، حكم، أكلات، نقاط، جولات) | ✅ شغّال على GitHub Pages | لا |
| PWA + عمل بدون إنترنت بعد أول تحميل | ✅ | لا |
| محرّك القواعد المشترك + 31 اختبار آلي | ✅ (تنفّذ محلياً وعلى CI) | لا |
| سيرفر الغرف (Colyseus) + `/health` + `/api/variants` | ✅ الكود جاهز ومُختبر على CI | **نعم — يستضاف على Node** |
| لعب أونلاين ٤ لاعبين مع كود غرفة، إعادة اتصال | 🟡 كود الغرفة جاهز، الواجهة لسا محلية فقط | **نعم** |
| حسابات/نتائج محفوظة بقاعدة بيانات (Prisma) | 🟡 المخطّط جاهز، بلا ترحيل/تشغيل | **نعم + Postgres** |

GitHub Pages **ستاتيك فقط** (ما فيه WebSocket ولا عمليات سيرفر). لذلك اللعب الجماعي ما بيشتغل على الرابط الحالي — يحتاج استضافة سيرفر (الخطوة الجاهزة: `render.yaml`، Render مجاني بلا بطاقة، بيدعم WebSocket؛ بس بينام بعد ١٥ دقيقة خمول ويصحى بعد ~دقيقة). التفاصيل في [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md).

---

## بنية الريبو (monorepo)

```
jokerna/
├─ shared/            @jokerna/shared — محرّك الطرنيب (TS بلا أي تبعيات)
│  ├─ src/cards.ts    ورق 52، ترتيب، نقاط
│  ├─ src/rng.ts      RNG بذر ثابت (mulberry32) — لعبة قابلة للتكرار
│  ├─ src/tarneeb/    types، variants، engine، bot
│  └─ test/           31 اختبار node:test (توزيع، مزايدة، حكم، أكلات، احتساب، بوتات)
├─ client/            @jokerna/client — React 18 + TS + Vite PWA (RTL عربي)
│  ├─ src/components/ HomeScreen، GameTable، CardView، Modals، Logo
│  ├─ src/game/       useTarneebGame (حالة اللعبة + دور البوتات)
│  └─ public/         manifest، sw.js، أيقونات، health.json
├─ server/            @jokerna/server — Express + Colyseus 0.18
│  ├─ src/app.ts      defineServer: /health، /api/variants، غرفة tarneeb
│  └─ src/rooms/      TarneebRoom (٤ كراسي، بوتات للكراسي الفاضية، إرسال يد كل لاعب فقط)
├─ prisma/schema.prisma  PostgreSQL (User، Match، MatchSeat، MatchRound، Friendship)
├─ brand/             الشعار SVG + دليل الهوية BRAND.md + مولّد الأيقونات
├─ docs/              ENVIRONMENT.md، ARCHITECTURE.md
├─ tools/make_icons.py  توليد أيقونات PWA وقت البناء
├─ .github/workflows/ ci.yml — اختبارات + بناء + نشر Pages + health check
├─ render.yaml        نشر السيرفر بضغطة (Render free web service)
└─ Dockerfile / docker-compose.yml
```

## التشغيل المحلي

```bash
npm install                 # Node 22+ (المجلدات: shared/server/client)
npm run test:shared         # اختبارات المحرّك (node --test مباشرة، بلا تبعيات)
npm run test:server         # اختبار /health و /api/variants
npm run build:client        # بناء الواجهة إلى client/dist
npm run start -w @jokerna/server   # السيرفر على http://localhost:2567 (health: /health)
npm run dev -w @jokerna/client     # واجهة التطوير على http://localhost:5173
```

الواجهة الحالية تلعب محلياً بالكامل باستخدام `@jokerna/shared` داخل المتصفح (ما فيه اتصال بالسيرفر بعد).

## قواعد الطرنيب المنفَّذة

- ٥٢ ورقة، ١٣ لكل لاعب، ٤ لاعبين، فريقين: (٠+٢) ضد (١+٣)، الشريك قبالك.
- المزايدة من ٧ لـ ١٣؛ كل مزايدة أعلى من السابقة؛ ٣ «بسّ» متتالية بعد أعلى مزايدة تقفل المزايدة؛ إذا الكل بسّ ← الموزّع مجبور على ٧ (`forcedDealerBid`).
- المعلن (الحكم) يختار لون الحكم؛ أول كبّوس يبدأه اللاعب اللي بعد المعلن.
- إلزام اتباع اللون المطلوب؛ إذا ما عندك منه، أي ورقة (أو حكم إجباري بنمط `strict`). أعلى ورقة باللون المطلوب أو أعلى حكم بتاخد الكبّوس.
- الاحتساب: نجح الطلب ← الفريق المعلن ياخد عدد أكلاته؛ فشل ← الخصم ياخد ١٣ (`defendersAll`) أو أكلاته هو (`defendersTricks`).
- الهدف 41/31/61؛ الموزّع يدور كل جولة؛ المباراة تنتهي عند بلوغ الهدف.
- الأنماط: `classic` ٤١، `brisk` ٣١، `long` ٦١، `noTrump` (بلا حكم)، `strict` (حكم إجباري + نقاط المدافع).
- البوت: تقدير الأكلات من الأوراق (A/K/Q/J + طول اللون)، مزايدة فقط إذا الفريق الخصم هو الأعلى، لعب «الأرخص للفوز»، عدم تجاوز الشريك، رمي الأوراق الميتة عند الفرصة.

## واجهات السيرفر

| Method | Path | الوصف |
|---|---|---|
| GET | `/health` | `{ ok, service, version, uptimeSec, now, games, seats }` |
| GET | `/api/variants` | الأنماط الخمسة بإعداداتها |
| GET | `/` | وصف الخدمة |
| WS | Colyseus room `tarneeb` | `joinOrCreate('tarneeb', { name, variant, withBots: true })` — رسائل: `start`, `action`, `rematch`؛ يبعت `state` (يدك فقط + القانوني الآن) و `error` |

## نشر السيرفر (يحتاج حساب)

1. Render → New → Blueprint → اختر ريبو `samskatim-dev/jokerna` (يقرأ `render.yaml`). الخطة المجانية بلا بطاقة ائتمان.
2. بعد ما يطلع الرابط `https://jokerna-server.onrender.com/health`، نربطه بالواجهة في المرحلة الثانية (`@colyseus/sdk` + `VITE_SERVER_URL`).

بدائل: Railway (رصيد 5$ شهرياً)، Fly.io (يحتاج بطاقة لرصيد 5$)، أي VPS. Deno Deploy ما بتناسب Colyseus (سيرفر Node بغرف دائمة).

## الاختبارات على CI

`.github/workflows/ci.yml` عند كل push على `main`:
1. اختبارات المحرّك (Node 24، بلا تبعيات).
2. `npm install` ثم typecheck + اختبارات السيرفر + `prisma validate`.
3. بناء الواجهة (tsc + vite) ورفعها كـ artifact.
4. نشر GitHub Pages ثم فحص صحّة الرابط (`health.json` + 200 على الرئيسية).

## المرحلة التالية

- المرحلة ٢: ربط الواجهة بغرفة Colyseus (إنشاء غرفة/كود دعوة، ٤ لاعبين، إعادة اتصال، بوتات للكراسي الفاضلة) + نشر السيرفر.
- المرحلة ٣: حسابات ومصادقة، حفظ المباريات بـ PostgreSQL + Prisma migrations، إحصاءات وترتيب.
- المرحلة ٤: ألعاب إضافية (هاند، باصرة…)، إشعارات، بطولات، غرف خاصة.

انظر [PROGRESS.md](PROGRESS.md) لسجل الحالة و[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) للتصميم و[brand/BRAND.md](brand/BRAND.md) للهوية.
