# تحليل البيئة — JOKERNA المرحلة ١

التاريخ: 2026-12-29. كل النقاط تحت من فحص فعلي وقت التنفيذ.

## ما توفّر فعلياً

| المكوّن | النتيجة |
|---|---|
| Node.js | 24.14.0 (يشغّل `.ts` مباشرة عبر type stripping) — `node --test` يشتغل بلا أي تبعيات |
| npm | 11.9.0 — لكن **بلا إنترنت**: DNS محجوب داخل bash (`Could not resolve host: registry.npmjs.org`) |
| git | **غير موجود** في sandbox |
| Deno | 2.3.3 موجود (غير مستخدم في المشروع) |
| Python | 3.12 + Pillow 10.3 + المكتبات المعتادة (استخدمناها لتوليد أيقونات PNG) |
| tsx | مثبّت عامّاً في بيئة Pally |
| PostgreSQL / Redis | **لا يوجد سيرفر محلي** |
| مخزن npm المحلي | فقط 47 حزمة أدوات (axios, cheerio, zod…) — **لا React/Vite/Colyseus/Prisma** |
| الكتابة على GitHub | متاحة عبر الـAPI (حساب `samskatim-dev`) — إنشاء/تعديل ملفات، workflows، Pages |

## النتيجة العملية

1. **الاختبارات المحلية:** `shared/` مكتوب بلا أي تبعيات، فاختباراته الـ31 اشتغلت فعلياً هنا بـ`node --test` (Node 24) قبل الدفع.
2. **بناء الواجهة والسيرفر:** لأن npm بلا إنترنت، `npm install` (React/Vite/Colyseus/Prisma) لازم يصير على GitHub Actions — وهذا ما يعمله `ci.yml` (يُنفّذ typecheck + اختبارات + build).
3. **الاستضافة:**
   - GitHub Pages: ستاتيك فقط ← تستضيف الواجهة (PWA + لعب محلي ضد بوتات). **لا WebSocket ولا عمليات خلفية** ← اللعب الجماعي ما بيشتغل على Pages.
   - سيرفر Colyseus لازم Node شغّال 24/7 (أو عند الطلب). الخيارات المجانية المتاحة في 2026:
     - **Render Web Service (free):** 750 ساعة/شهر، بلا بطاقة ائتمان، يدعم WebSocket. بينام بعد 15 دقيقة خمول (أول طلب بعدها ياخد ~دقيقة). **الخيار المعتمد** — `render.yaml` جاهز.
     - Railway: رصيد استخدام 5$/شهر (سيرفر صغير بيقعد صاحي طول الشهر تقريباً).
     - Fly.io: رصيد 1$ مرة واحدة بلا بطاقة (ينتهي بعد 7 أيام)، 5$/شهر ببطاقة.
     - Colyseus Cloud: 15$/شهر (مدفوع).
     - Deno Deploy: مجاني بس ما بيشغّل Colyseus (يحتاج Node rooms/presence/driver؛ ممكن مستقبلاً نكتب سيرفر WebSocket خفيف على Deno — إعادة كتابة).
   - **الخلاصة:** الربط الفعلي للسيرفر يحتاج حساب استضافة لمحمد (Render: تسجيل بجوجل/GitHub ثم Blueprint — دقيقة عمل). محمد ما عنده كمبيوتر (أندرويد فقط)، فبديل التشغيل المحلي للسيرفر: GitHub Codespaces (مجاني 120 ساعة/شهر، من المتصفح على التليفون) أو Termux على الجهاز (محلي/LAN فقط، مو عام).
4. **قاعدة البيانات:** Prisma schema جاهز (PostgreSQL)؛ التشغيل يحتاج Render Postgres (مجاني 30 يوم) أو Neon/Supabase (مجاني). مش مطلوب للمرحلة ١ (الغرف بالذاكرة).

## ما لم نستطع التحقق منه هنا

- `npm install` الكامل (React/Vite/Colyseus/Prisma) — يتحقق على CI.
- تشغيل السيرفر فعلياً مع Colyseus — اختبار `server/test/health.test.ts` جاهز ويشتغل على CI.
- نشر Pages — تفعيل Pages بوضع GitHub Actions تم من الـAPI.

## كيف نتحقق

- `ci.yml` ← jobs: `shared-tests`، `server`، `client`، `deploy` (يتضمن Health check على الرابط المنشور).
- فحص يدوي سريع بعد النشر: `curl https://samskatim-dev.github.io/jokerna/health.json`.
