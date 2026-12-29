# JOKERNA — التصميم التقني

## نظرة عامة

```
┌──────────── client (PWA) ──────────────┐        ┌──────── server ────────┐
│ React 18 + TS + Vite — RTL Arabic      │        │ Express: /health       │
│ useTarneebGame ── يلعب محلياً بـshared   │  WS    │ /api/variants          │
│  (نفس المحرّك يُستخدم لاحقاً مع الغرف)    │◄──────►│ Colyseus 0.18:         │
│ PWA: manifest + sw.js + أيقونات        │        │  room "tarneeb"        │
└────────────────────────────────────────┘        └───────────┬────────────┘
                                                             │ Prisma (Phase 3)
                                                        PostgreSQL
```

## المحرّك المشترك `@jokerna/shared`

- **بلا تبعيات**، TypeScript قابل للتشغيل مباشرة على Node 24 وفي المتصفح (Vite alias `@shared`).
- **حتمي (deterministic):** `createGame({ seed, variant, dealer })` + RNG mulberry32 داخل الحالة ← نفس البذر = نفس التوزيع ونفس لعب البوتات.
- **الحالة كلها JSON:** `hands, phase, turn, bids, highestBid, highestBidder, declarer, trump, trick, tricksWon, teamScores, lastTrick, roundSummary, history, winnerTeam, seq`. `seq` يزيد مع كل أمر (يصلح كنسخة شبكة).
- **آلة الحالات:** `bidding → trump → playing → roundEnd → (nextRound) → bidding … → gameEnd`.
- **الأوامر:** `bid | chooseTrump | play | nextRound` — كلها تُمرَّر عبر `applyAction(state, action)` التي تتحقق من كل شيء وترمي `TarneebError` مع `code` (`out_of_turn`, `bid_too_low`, `must_follow_suit`, …) وترجع `{ state, events }`.
- **البوت** في المحرّك ذاته (يستخدمه الفرونت الآن وسيرفر الغرف لملء الكراسي لاحقاً).

### نقاط قرار (قابلة للتغيير عبر `variant`)
| القاعدة | الافتراضي | الخيارات |
|---|---|---|
| الهدف | 41 | 31 / 41 / 61 |
| أدنى مزايدة | 7 | 1..13 |
| فشل الطلب | الخصم +13 | الخصم ياخد أكلاته فقط (`defendersTricks`) |
| الكل بسّ | الموزّع مجبور على 7 | إعادة توزيع (`forcedDealerBid: false`) |
| بلا حكم (NT) | ممنوع | مسموح (`allowNoTrump`) |
| حكم إجباري عند الخلو من اللون | لا | نعم (`mustTrumpWhenVoid`) |

## السيرفر `@jokerna/server`

- `defineServer` من Colyseus 0.18: `routes` (createEndpoint) + `express` callback (CORS، `/`) + `rooms: { tarneeb: defineRoom(TarneebRoom) }`.
- `TarneebRoom`:
  - `maxClients = 4`؛ كل عميل يُسند له أول كرسي فاضي (0..3).
  - الحالة المُتزامنة (`@colyseus/schema`) لا تحمل أوراق اللاعبين — فقط الكراسي، الطور، الجولة، النقاط.
  - الحالة الكاملة للمحرّك تبقى خاصة بالسيرفر؛ كل عميل يستلم `state` **مفلترة**: يده فقط + عدد أوراق الباقين + القانوني الآن.
  - عند خروج لاعب يتحول كرسيه لبوت (الباقون يكمّلون).
  - `withBots: true` مع أول منضم: يعبّي الكراسي 1-3 ببوتات ويبدأ فوراً.
  - رسائل: `start` (المضيف/كرسي 0)، `action` (bid/chooseTrump/play/nextRound)، `rematch`.
- `/health` يرجع `{ ok, service: "jokerna-server", version, uptimeSec, now, games, seats }` — مناسب لـRender Health Check.

## الواجهة `@jokerna/client`

- بلا راوتر وبلا مكتبة حالة: `App` (home/table) + `useTarneebGame` (الحالة + مؤقّت البوت 780ms + أفعال الإنسان).
- شاشة اللعب: ٣ مقاعد + لوح الكبّوس، شريط مزايدة، يد ملوّنة (الحكم ذهبي، غير القانوني باهت)، نوافذ: اختيار الحكم، نتيجة الجولة، نهاية اللعبة.
- تصميم: كحلي داكن + ذهبي + أبيض + رمادي + أخضر/أحمر (انظر `brand/BRAND.md`).
- PWA: manifest عربي RTL، أيقونات 192/512/maskable، service worker بسيط (app-shell + network-first للتنقّل).
- `base: './'` حتى يشتغل على GitHub Pages تحت `/jokerna/` وأي مضيف آخر.

## قاعدة البيانات (Prisma / PostgreSQL)

`User`, `Match`, `MatchSeat`, `MatchRound`, `Friendship`. المباراة تحمل `seed`, `variantId`, `roomCode` (للغرف)، والجولات تُخزَّن صفاً لكل جولة (نفس حقول `RoundSummary`). الأموال/الرقائق **خارج النطاق** عمداً في المرحلة ١.

## الأمان والنزاهة

- كل التحقق على السيرفر (`applyAction`) — العميل ما يقدر يزوّر ورقة أو دور.
- العميل لا يستلم أوراق غيره أبداً (`viewFor`).
- البذر (seed) يبقى على السيرفر للغرف الأونلاين؛ في المحلي طبعاً بمتصفح اللاعب.
- CORS مضبوط عبر `CORS_ORIGIN` (افتراضي `*` للتطوير؛ للإنتاج نحدّده على أصل Pages).
