# JOKERNA — PROGRESS

آخر تحديث: 2026-12-29 14:50 (نهاية المرحلة ١)

## الحالة — كل شيء أخضر

- [x] تحليل البيئة وتوثيقه — `docs/ENVIRONMENT.md`
- [x] محرّك الطرنيب `shared/` (بلا تبعيات) + 31 اختبار — نجح محلياً وعلى CI (Node 24)
- [x] السيرفر `server/`: Express + Colyseus 0.18، `/health`، `/api/variants`، غرفة `tarneeb` — typecheck + 3 اختبارات health نجحت على CI + `prisma validate` نجح
- [x] Prisma schema (PostgreSQL) — `prisma/schema.prisma` (تم التحقق منه)
- [x] الواجهة `client/`: React 18 + TS + Vite PWA RTL — `tsc` + `vite build` نجحا (اختبارات المحرّك تثبت القواعد؛ الواجهة ما انفحصت بصرياً بمتصفح حقيقي بعد)
- [x] الهوية: شعار SVG أصلي + مولّد أيقونات PNG (192/512/maskable/180) — الأيقونات مولّدة وموجودة عالـPages
- [x] CI: كل الـjobs نجحت (shared-tests، server، client، deploy + health check) — run 52523527418
- [x] GitHub Pages مفعّل ونشر: https://samskatim-dev.github.io/jokerna/
- [x] `render.yaml` + `Dockerfile` + `docker-compose.yml` + README + ARCHITECTURE + BRAND
- [ ] نشر السيرفر على Render (يحتاج حساب محمد — Blueprint جاهز، دقيقة عمل)

## المعاينة
- https://samskatim-dev.github.io/jokerna/ (واجهة + لعب محلي ضد ٣ بوتات)
- https://samskatim-dev.github.io/jokerna/health.json (فحص الصحة الثابت — ok:true)

## الاستئناف / الخطوات الجاية
1. **فحص بصري على التليون:** افتح رابط المعاينة، جرب جولة كاملة (مزايدة ← حكم ← ١٣ أكلات) وسجل أي خلل بالـCSS/التخطيط (خصوصاً: لوحة الكبّوس مع الشاشات القصيرة، تراكب أسماء المقاعد مع الكروت).
2. **نشر السيرفر:** Render → New → Blueprint → ريبو `samskatim-dev/jokerna` → انطلق `https://jokerna-server.onrender.com/health`. (مجاني بلا بطاقة؛ بينام ١٥ دقيقة ويصحى ~دقيقة).
3. **مرحلة ٢ — الربط أونلاين:** ضيف `@colyseus/sdk` للوحة الواجهة، واجهة «لعب مع الأصدقاء» (إنشاء غرفة / كود دعوة)، استقبال `state` المفلوطر (`viewFor`) بدل المحرّك المحلي، إعادة اتصال.
4. **مرحلة ٣:** حسابات (JWT/Arnmar)، Prisma migrations + Render Postgres، حفظ المباريات والجولات، إحصاءات.
5. **مرحلة ٤:** ألعاب إضافية (تركس، بلوت، دومينو، لودو، جاكارو)، XP/عملات بسجل معاملات، بطولات، دردشة.

## ملاحظات تقنية مهمة للإستئناف
- **Colyseus 0.18:** `Room<{ state: State }>` (مش `Room<State>`) وتعيين `this.state = new State()` بدل `setState`. الـtsconfig لازم `allowImportingTsExtensions` و`experimentalDecorators`.
- **بناء الواجهة:** أيقونات PNG تتولد وقت الـCI عبر `tools/make_icons.py` (Pillow)؛ ما في ملفات PNG بالريبو.
- **الدفع:** من `tmp/jokerna` تعديل محلي ثم `GITHUB_COMMIT_MULTIPLE_FILES`؛ شغل `node --test shared/test/*.test.ts` محلياً قبل أي دفع للمحرّك.
- **البيئة:** bash بلا إنترنت ولا git؛ كل `npm install`/build يصير عالـActions.
