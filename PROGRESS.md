# JOKERNA — PROGRESS

منصة ألعاب ورق/طاولة عربية أونلاين (React+TS+Vite PWA · Colyseus+Express · Prisma/PostgreSQL).
المعاينة: https://samskatim-dev.github.io/jokerna/ · الصحة: https://samskatim-dev.github.io/jokerna/health.json

## v0.7 — «٤٠٠» جاهزة للعب + محرّك كامل مختبَر (2026-12-29)

### أ) محرّك «٤٠٠» — `shared/src/fourhundred/`
- `types.ts`: `FourHundredState` / `FourHundredVariant` / الأحداث / `FourHundredError`. الحالة كلها JSON (`schema:1`, `rng`, `bids`, `bidOrder`, `tricks`, `voidDeals`, `history`).
- `variants.ts`: `classic` (لبناني · هدف ٤١ · الكبة حكم دائم · طلب ٢–١٣ · لاعب واحد بس يطلب ١٣ · مجموع الطلبات ≥ ١١ وإلا إعادة توزيع · حدود دنيا صاعدة عند ٣٠/٤٠/٥٠+ ومجموع ١٢/١٣/١٤+ · جدول جواكر/400score.app) · `quick21` (هدف ٢١) · `noRising` (بلا حدود صاعدة) · `pagat13` (جدول Pagat اللبناني + طلب ١٣: كل الأكلات = فوز فوري وأي أكلة خسرانة = خسارة فورية).
- `engine.ts`: `createFourHundredGame({seed, variant, dealer})` · `applyFourHundredAction` (`bid` / `play` / `nextDeal`) · `legalFourHundredBids` / `legalFourHundredPlays` · `fourHundredMinBid` / `fourHundredMinTotal` / `fourHundredBidValue` · `fourHundredTrickWinner` (أعلى كبة وإلا أعلى اللون النازل) · فحص الفوز (٤١ + الشريك > ٠ · الفريقين مع بعض = مجموع الفريقين الأعلى · تعادل · إعادة توزيع بدون تغيير رقم الجولة · حماية ٢٠٠ جولة).
- `bot.ts`: `fourHundredEstimateTricks` · `fourHundredChooseBid` (يلتزم بالحد الأدنى، آخر مين بيطلب يرفع المجموع للحد المطلوب، ما يطلب ١٣ إذا اناخد) · `fourHundredChoosePlay` (يتبع اللون، ياخد بأرخص ورقة، يفضّل الجانبي عالحكم، يرمي أوطى ورقة إذا الشريك رابح أو الطلب مكتمل) · `playFourHundredOut`.
- **التوثيق**: `docs/RULES-400.md` — كل قاعدة بمصدرها (Jawaker AR/EN · Pagat Forty-One · 400score.app · Diwaniye · MyGameCloset) + الاختلافات بين الطاولات وشنو اعتمدنا وشو لأ.

### ب) واجهة طاولة ٤٠٠ — `client/src/screens/FourHundredTableScreen.tsx` + `client/src/game/useFourHundredGame.ts`
- شريط طلب: أزرار من الحد الأدنى (حسب النقاط) لـ١٣ مع تعطيل غير المسموح + معاينة قيمة الطلب + زر «اطلب».
- المقاعد: شريحة «طلب N · أخذ M» (أخضر إذا وفّى وأحمر إذا فشل) + النقاط + عدد الأوراق.
- وسط الطاولة: شريحة «الحكم ♥ كبة» + «مجموع الطلبات N / الحد الأدنى M» أثناء الطلب + منطقة الأكلات مع أنيميشن الجمع وبانر الفائز (`CollectFx`).
- ملخص الجولة: جدول (اللاعب · طلب · أخذ · النقاط · المجموع) + مجموع الفريقين + ملاحظة طلب ١٣ الفوري. نهاية اللعبة: ترتيب الفرق + نقاط الأربعة. سجل/دردشة/ملصقات/إعدادات مثل باقي الطاولات.
- `client/src/styles-v07.css` · الراوتر `#/game/tarneeb400` · `PartyScreen` بيعرض أنماط ٤٠٠ · `client/src/data/fourhundred-catalog.ts` بتحوّل بطاقة `tarneeb400` لـ**جاهزة**.

### ج) غرفة السيرفر — `server/src/rooms/FourHundredRoom.ts`
- Colyseus، السيرفر مرجع الحالة: `applyFourHundredAction` لكل حركة + رؤية مفلترة (`fourHundredViewFor`: إيد اللاعب فقط + `legal.bids` و`legal.cards`) + بوتات للمقاعد الفاضية + rematch + `nextDeal` من المضيف.
- `server/src/app.ts`: غرفة `fourhundred` + `/api/fourhundred-variants` + تحديث `/`.

### د) التحقق
- محلياً: `node --test shared/test/fourhundred.test.ts shared/test/fourhundred-bot.test.ts` → **٤٢/٤٢** ✅ (٣١ محرّك + ١١ بوت). المجموع الكلي: **١٦١/١٦١** ✅ (طرنيب ٣١ · تركس ٣٦ · استيميشن ٢٥ · ليخة ٢٧ · ٤٠٠ ٤٢).
- `deno check client/src/App.tsx`: ✅ بلا أخطاء. CI (typecheck سيرفر + اختبارات + vite build + Pages + health) على GitHub Actions.
- نسخة: `0.7.0` (package.json ×٤ + vite config + health.json).

### هـ) اتجاه محمد الموسّع (نفس اليوم)
- المطلوب: دراسة جواكر أعمق لكل الأنظمة + مكتبة ألعاب عربية أوسع (بلوت، هاند، جاكارو، دومينو، طاولة زهر، كونكان، كوت بو ستة، محيبس، الروندة…) كل واحدة بمحرّك كامل موثّق + سيرفر مصدر الحقيقة (حفظ/استعادة) + واجهة تجارية + أنظمة اجتماعية حقيقية + هوية + اختبارات. الخطة بـ`docs/ROADMAP-EXPANSION.md`.
- التالي: **بلوت** ← دومينو ← جاكارو ← لودو ← هاند.

---

## ملخّص الإصدارات السابقة (2026-12-29)

### v0.6 — «ليخة» جاهزة + دراسة جواكر المعمّقة
- محرّك ليخة (`shared/src/leekha/`): ٤ لاعبين بفريقين، ١٣ ورقة، تمرير ٣ أوراق يمين/يسار بالتبادل، بلا حكم، تلييخ إجباري Q♠/10♦، نقاط ١٣/١٠/١، أول فريق يوصل الهدف (١٠١/٥١/١٥١) يخسر. ٢٧ اختبار + بوت.
- شاشة `LeekhaTableScreen` + `useLeekhaGame` + `styles-v06.css` + `LeekhaRoom` + `/api/leekha-variants` + بطاقة كتالوج جاهزة.
- `docs/JAWAKER-DEEP-STUDY.md`: خريطة طبقات جواكر، ١٠ مبادئ، جدول تدقيق جوكرنا مقابل جواكر، خطة الجاي. (الحدود: ما فتحنا التطبيق ولا الصفحات الداخلية؛ `jawaker.com/games` رجّع not_there؛ ترتيب الشاشات استنتاج معلَّم.)

### v0.5 — إصلاحات محمد بعد تجربة اللايف
- جمع الورق: آخر ورقة تبقى ~٤٧٠ms ثم الأوراق تسافر بموجة لمقعد الفائز مع بانر (اسم + صورة) — `CollectFx` + `@keyframes cardCollect`؛ `COLLECT_MS` ١٩٠٠–٢٦٠٠ms واللعب/الجولة التالية تنتظر خلصان الحركة.
- يد اللاعب أكبر وأعلى (`--card-w: clamp(48px,13.2vw,84px)`) · الأصدقاء انتقلوا ورا أيقونة بالهيدر · ملصقات دردشة بصوت (١٢ ملصق) داخل الطاولة · كروت أكبر · أصوات ورق حقيقية (deal/card/collect) · كاش-باستنغ للـassets + `sw.js` v3 network-first + نسخة التطبيق بالفوتر.

### v0.4 — محرّك «استيميشن» + شاشة + غرفة
- `shared/src/estimation/`: ٤ لاعبين بفرق (و`solo18` فردي)، مزايدة ٤→١٣ مع حكم أو بلا حكم، «باص» و«داش كول»، الكول والتقدير بالدور، حساب الإصابة/الخطأ/الريسك ×٢–×٤، صعايدة (×٢ حتى ×٨). ٢٥ اختبار.
- `EstimationTableScreen` + `useEstimationGame` + `EstimationRoom` + `/api/estimation-variants` + بطاقة جاهزة. أنماط: `teams30` · `rounds18` · `rounds24` · `solo18` · `quick`.

### v0.3 — محرّك «تركس» + مكتبة ٢٦ لعبة عربية + تحقق السيرفر
- `shared/src/trix/`: ٤ لاعبين فرديين، ٤ ممالك × ٥ طلبات = ٢٠ جولة، شيخ الكبة/البنات/الديناري/اللطوش/التركس، التدبيل، إعادة التوزيع على الأونات. ٣٦ اختبار (٣١ مع طرنيب + بوت ١٠).
- `TrixTableScreen` + `useTrixGame` + `TrixRoom` + `/api/trix-variants`؛ جمع الورق `useCollectFx`.
- `client/src/data/games.ts`: ٢٦ لعبة عربية موثّقة (١٨ بلد · ٦ مناطق) بمصادر لكل لعبة وحالة صريحة (`ready` / `soon` بسبب `pending`) + صفحة لعبة بشرح كامل قبل اللعب + أنماط + أزرار لعب سريع/غرفة/دعوة واتساب.

### v0.2 — هوية «Midnight Royale» وإعادة بناء الشاشات
- كحلي/أزرق ملكي/ذهبي، Cairo + Reem Kufi، RTL، Splash، مكتبة، طاولة، بروفايل/أصدقاء/نوادي/أحداث/متجر/مهام (بيانات ديمو معلَّمة تجريبي).

### v0.1 — محرّك الطرنيب + الهيكل
- `shared/src/tarneeb/`: ٤ لاعبين بفرق، مزايدة، حكم (أو بلا حكم)، أكلة، حساب ٤١، أنماط `classic/brisk/long/noTrump/strict`، ٣١ اختبار.
- monorepo (shared/server/client/prisma) + غرفة `tarneeb` + `/health` + `/api/variants` + CI ينشر GitHub Pages + health check + `render.yaml` للسيرفر (مجاني، بينام بعد ١٥ دقيقة، بدو حساب Render عند محمد).

---

## المعاينة والتحقق
- المعاينة: https://samskatim-dev.github.io/jokerna/ (ستاتيك: كل الألعاب ضد بوتات؛ الأونلاين الحقيقي بيحتاج السيرفر على Render).
- الاختبارات المحلية: `node --test shared/test/*.test.ts` → ١٦١/١٦١.
- فحص الواجهة: `deno check --config tmp/check/deno.json tmp/jokerna/client/src/App.tsx`.

## الجاي (مرتّب)
1. **بلوت** (صن/شريك/حكم + حساب ٤٠) ← دومينو ← جاكارو ← لودو ← هاند ← طاولة زهر ← كوت بو ستة ← محيبس ← روندة.
2. تحديث `docs/JAWAKER-DEEP-STUDY.md` بجدول الأنظمة السبعة عشر + كيف يُنفَّذ كل واحد.
3. حفظ المباريات بـPrisma (snapshot/جولة) + استعادة بعد الانقطاع (`allowReconnection`) + نشر Render لتفعيل الأونلاين.
4. الحسابات والأصدقاء والنوادي/البطولات/المتجر ببيانات سيرفر حقيقية بدل الديمو.

## ملاحظات تقنية للاستئناف
- نمط كل لعبة: `shared/src/<game>/{types,variants,engine,bot}.ts` + `shared/test/<game>*.test.ts` + `use<Game>Game.ts` + `<Game>TableScreen.tsx` + `<Game>Room.ts` + `<game>-catalog.ts` (patch للكتالوج) + غرفة/endpoint بـ`server/src/app.ts` + `docs/RULES-<GAME>.md`.
- الدفع: `GITHUB_COMMIT_MULTIPLE_FILES` على `samskatim-dev/jokerna` فرع `main` من `tmp/jokerna`.
- البيئة: bash بلا إنترنت/جيت/متصفح/node_modules؛ الاختبارات بـ`node --test` (Node 24 يشغّل TS)، وفحص الواجهة بـ`deno check --config ../check/deno.json client/src/App.tsx` من مجلد `tmp/jokerna`.
- درس v0.3: GitHub App ما بيقدر يـpush تعديل على `.github/workflows/*` بدون workflows permission — أي تعديل workflow لازم يروح بكميت منفصل.
- الأونلاين لسا ما بينفع على Pages الستاتيك؛ `VITE_SERVER_URL` + `@colyseus/sdk` لازم يتربطوا بعد نشر Render.

آخر تحديث: 2026-12-29 (v0.7 — ٤٠٠ جاهزة: محرّك + ٤٢ اختبار + طاولة + غرفة + توثيق)
