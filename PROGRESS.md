## حالة v0.3 (2026-12-29)

- [x] تركس: ٤ ممالك × ٥ طلبات + ٤ نسخ محلية — `shared/src/trix/*` + اختبارات 67/67
- [x] طاولة تركس بالواجهة (`screens/TrixTableScreen.tsx`, `game/useTrixGame.ts`)
- [x] أنيميشن جمع الورق للفائز مع اسمه (`game/useCollectFx.ts`, مشترك مع الطرنيب)
- [x] أوراق أوضح وأرقام أكبر (`components/CardView.tsx` + `styles.css`)
- [x] مكتبة ٢٦ لعبة عربية بتصنيف بلد/نوع (`data/games.ts`, `screens/LibraryScreen.tsx`)
- [x] غرفة السيرفر `rooms/TrixRoom.ts` + `/api/trix-variants`
- [x] CI نظيف (contents: read، بلا materialize) والنشر شغال
- [x] الطرح على https://samskatim-dev.github.io/jokerna/ (run 52561443321 أخضر، health.json ok:true)
- [ ] اختبار بصري بمتصفح حقيقي (جوال صغير + أفقي): طاولة تركس، جمع الورق، الأوراق الجديدة، المكتبة
- [ ] محرّكات الألعاب التالية حسب شعبية المكتبة: استيميشن → ليخة → ٤٠٠ → بلوت → دومينو
- [ ] ربط الواجهة بالسيرفر للأونلاين الحقيقي (`@colyseus/sdk` + `VITE_SERVER_URL`) بعد نشر Render
- [ ] حسابات JWT + Prisma migrations + حفظ مباريات

### نتيجة النشر (2026-12-29 18:16 Beirut)
- ✅ الدفع انفكّ: كانت p3.b64 مشوّهة (خطأ حرف واحد H7→H8) فـ gzip طلع CRC error. صلّحناها + قسّمنا p3 إلى p3a..p3f وعدّلنا الـworkflow يقرأهم.
- ✅ materialize نجح: 36 ملف انكتبوا (Trix engine/tests/screens + games library + styles + server room) وtools/payload انحذف.
- ⚠️ أول مرة فشل الـpush: GitHub App ما بيقدر يعدّل `.github/workflows/ci.yml` بدون workflows permission → الحل: خطوة الـcommit صارت `git checkout HEAD -- .github/workflows/ci.yml`، وبعدين رجّعنا ci.yml النظيف بكميت منفصل.
- ✅ ci.yml النظيف رجع (contents: read، بلا materialize).
- ✅ آخر تشغيل CI (run 52561443321 على 5d5a200): shared 67 اختبار ✅ · server typecheck+tests+prisma ✅ · client tsc+vite build ✅ · deploy Pages + health check ✅.
- ✅ الموقع اللايف https://samskatim-dev.github.io/jokerna/ فيه «تركس — ٤ ممالك · ٥ طلبات» بالرئيسية والمكتبة (health.json ok:true).
- ⏳ ما تحقّق بصرياً (بدون متصفح بالبيئة): أنيميشن جمع الورق، الأوراق الأكبر، رحلة اللعب عالطاولة.
