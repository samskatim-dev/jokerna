# JOKERNA — PROGRESS

آخر تحديث: 2026-12-29 (المرحلة ١)

## الحالة

- [x] تحليل البيئة وتوثيقه — `docs/ENVIRONMENT.md`
- [x] محرّك الطرنيب `shared/` (بلا تبعيات) + 31 اختبار آلي — كلها ناجحة محلياً على Node 24
- [x] السيرفر `server/`: Express + Colyseus 0.18، `/health`، `/api/variants`، غرفة `tarneeb` (٤ كراسي، بوتات، رؤية مفلترة لكل لاعب)
- [x] Prisma schema (PostgreSQL) — `prisma/schema.prisma`
- [x] الواجهة `client/`: React 18 + TS + Vite PWA RTL — لعب كامل ضد ٣ بوتات، ٥ أنماط، PWA
- [x] الهوية: شعار SVG أصلي + مولّد أيقونات PNG (192/512/maskable/180) + `brand/BRAND.md`
- [x] CI: اختبارات + typecheck + بناء + نشر GitHub Pages + Health check — `.github/workflows/ci.yml`
- [x] `render.yaml` + `Dockerfile` + `docker-compose.yml` + README + ARCHITECTURE
- [ ] تشغيل CI أول مرة للتأكد من `npm install` وبناء Vite (يحدث على GitHub)
- [ ] نشر السيرفر على Render (يحتاج حساب محمد — Blueprint جاهز)

## المعاينة
- https://samskatim-dev.github.io/jokerna/
- https://samskatim-dev.github.io/jokerna/health.json

## الاستئناف
- أي تعديل: edit في `tmp/jokerna` ثم دفع المتغيّر فقط عبر GitHub API.
- الجولة القادمة: مراجعة نتائج CI (`GITHUB_LIST_WORKFLOW_RUNS_FOR_A_REPOSITORY`) وإصلاح أي خطأ typecheck/build.
- المرحلة ٢: ربط الواجهة بغرفة Colyseus (`@colyseus/sdk`): joinOrCreate('tarneeb', { withBots: true }) ووضع «غرفة بكود دعوة»، ثم نشر السيرفر على Render.
