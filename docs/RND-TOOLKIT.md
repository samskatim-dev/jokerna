# RND-TOOLKIT — سجل أدوات مركز البحث والتطوير (JOKERNA)

آخر تحديث: 2026-12-29 · المسؤول: pally (نامي) لصالح محمد سقاطي
نطاق: حزمة الأدوات للعبة/المشروع ثلاثي الأبعاد (JOKERNA 3D وأي مشهد يشبه «حارات سوريا»)، Three.js + WebGL على الموبايل.
الملفات المرافقة في `docs/rnd-toolkit/`:
`package.json` (التثبيت المثبَّت pinned) · `candidates.json` (بيانات npm الرسمية كاملة) · `lock-snapshot.json` (tarball + integrity لكل حزمة) · `verify-compat.mjs` (فاحص التوافق) · `compat-report.txt` (نتيجة آخر تشغيل).

---

## 0) خلاصة القرارات (TL;DR)

| الحاجة | المكتبة المعتمدة | الإصدار المثبّت | المصدر الرسمي | الترخيص |
|---|---|---|---|---|
| محرك العرض 3D | **three.js** | **0.187.0** (r187) | https://threejs.org/ · https://github.com/mrdoob/three.js | MIT |
| فيزياء | **@dimforge/rapier3d-compat** | **0.21.0** | https://rapier.rs/docs/user_guides/javascript/getting_started_js/ · https://github.com/dimforge/rapier | Apache-2.0 |
| تحميل glTF/GLB + أنيميشن | **GLTFLoader + AnimationMixer** (من addons داخل three نفسها) | مدمجة مع r187 | https://threejs.org/docs (JSDoc API) | MIT |
| Post-processing | **postprocessing** (pmndrs) | **6.39.6** | https://github.com/pmndrs/postprocessing | Zlib |
| Navigation Mesh | **@recast-navigation/core + /three** | **0.44.0** | https://github.com/isaac-mason/recast-navigation-js | MIT |
| Raycast/تصادم ضد مستوى | **three-mesh-bvh** | **0.10.1** | https://github.com/gkjohnson/three-mesh-bvh | MIT |
| ضغط/تحسين المجسمات | **meshoptimizer** + **@gltf-transform/cli** | **1.3.0** / **4.5.1** | https://github.com/zeux/meshoptimizer · https://gltf-transform.dev | MIT |
| صوت | **Web Audio API** + `THREE.AudioListener/PositionalAudio` (مدمج) | أصلي في المتصفح | https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API · https://threejs.org/docs | — |
| Bundler | **Vite** | **8.4.6** | https://vite.dev · https://github.com/vitejs/vite | MIT |
| Types | **@types/three** | **0.187.0** | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/three | MIT |
| قياس أداء | **stats.js** (أو `three/addons/libs/stats.module.js`) | 0.17.0 | https://github.com/mrdoob/stats.js | MIT |
| لوحة ضبط dev | **lil-gui** (dev فقط) | 0.21.0 | https://github.com/georgealways/lil-gui | MIT |

**ثلاثة قرارات مهمة سببها دليل من npm/الإصدارات (وليس رأي):**
1. **three مثبّت على 0.187.0 وليس الأحدث 0.188.0**: `postprocessing@6.39.6` يطلب peer `three >= 0.168.0 < 0.188.0`، أي أن 0.188.0 **خارج** نطاقه الرسمي. وكمان دليل إصدار r188 (github.com/mrdoob/three.js/releases): أزال `SSAOPass` و`GTAOPass` و`SAOPass` و`SSRPass` من addons الـWebGL (البديل: `GTAONode/SSAONode` مع `WebGPURenderer` فقط). للسنة الحالية WebGL + موبايل، r187 أنسب وأأمن.
2. **ممنوع @react-three/fiber/drei مع عميل jokerna الحالي**: `@react-three/fiber@9.8.2` يطلب `react >=19 <19.4` و`@react-three/drei@10.7.9` يطلب `react ^19`، بينما `client/package.json` على `react ^18.3.1`. الحل: three خام داخل React عبر `useEffect` + `ref` على `<canvas>` (بدون تبعية إضافية)، أو ترقية React 19 لاحقاً كقرار منفصل.
3. **الفيزياء بـ compat**: `@dimforge/rapier3d-compat@0.21.0` يضمّ WASM كـbase64 داخل JS فيعمل مع GitHub Pages بلا إعداد ملفات wasm؛ الثمن أن الحزمة حجمها الخام ~15MB (منها الـwasm). البديل `@dimforge/rapier3d@0.21.0` (5MB خام) يحتاج تقديم ملف `.wasm` عبر Vite static import.

---

## 1) بيئة العمل والقيود الموثّقة

مُتحقَّق منها فعلياً في هذا التشغيل:

- `node v24.14.0` · `npm 11.9.0` · `python 3.12.16` متوفرة محلياً.
- **لا إنترنت داخل bash**: `npm view three version` تنتهي بمهلة (timeout 30s)، فـ`npm install` محلي **مستحيل**. كل النسخ الرسمية أعلاه مسحوبة بـ`read_link` من `registry.npmjs.org`.
- **لا GPU محلياً**. أي FPS محلي أو على CI (SwiftShader) هو **مقياس نسبي فقط**، ليس تجربة هاتف حقيقية.
- **لا `node_modules`** في `tmp/jokerna`، ما يعني أن «اختبار التشغيل» الحقيقي يجب أن يجري إما على GitHub Actions (كما في حارات سوريا) أو على تلفون محمد.
- القيود التالية تخص بيئة الأدوات: لا تثبيت حزم، لا تشغيل متصفح، لا تصدير للحزمة النهائية (bundle) هنا.

---

## 2) سجل الأدوات (كل أداة بحقولها)

### 2.1 three.js — الإصدار 0.187.0 (وهو `r187`، صدر 30 Oct 2026)
- **الترخيص**: MIT. حجم الحزمة غير مضغوط ~21MB (المصدر + addons)، المستخدم فعلياً يُقلَّص بالـtree-shaking.
- **سبب الاختيار**: المكتبة المرجعية لـ3D على الويب؛ الشيء المهم في r187 أن معظم ما نحتاجه موجود في `three/addons` نفسه: `GLTFLoader`, `DRACOLoader`, `MeshoptDecoder`, `OrbitControls`, `EffectComposer/OutputPass`, `SkeletonUtils`, `BufferGeometryUtils`, `stats.module.js`, `lil-gui.module.min.js`.
- **منافذ الحزمة (exports)**: `"."` → `build/three.module.js` (ESM) و`build/three.cjs`، و`"./addons/*"` → `examples/jsm/*`، و`"./webgpu"` → `build/three.webgpu.js`، و`"./tsl"`.
- **وجود addons في r187 مُتحقَّق منه**: `examples/jsm/libs` يحوي `meshopt_decoder.module.js` (29KB)، `draco/`، `basis/`، `stats.module.js` (3.5KB)، `lil-gui.module.min.js`، `fflate.module.js`، `ktx-parse.module.js` (المصدر: mrdoob/three.js، الوسم r187).
- **التثبيت**: `npm i three@0.187.0` + `npm i -D @types/three@0.187.0`.
- **الاستخدام**:
  ```js
  import * as THREE from 'three';
  import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
  import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  ```
- **تغييرات إصدارات تخصنا (من Migration Guide الرسمي وrelease notes)**:
  - r188: `AmbientLight/HemisphereLight` يضيفان انعكاسات specular لـ`MeshStandardMaterial/MeshPhysicalMaterial` (المعادن لا تبقى سوداء بلا env map؛ خفّض intensity الإضاءة إن عندك env map).
  - r188: multi-bounce AO يخفّف الـocclusion على الأسطح اللامعة/المعدنية (لا ترفع `aoMapIntensity` فوق 1).
  - r188: `LightProbe` مهجور ولا يضيف إضاءة (`Scene.environment` أو `LightProbeGrid`).
  - r188: `LOD` اكتسب `transition` (crossfade بين المستويات، عبر TSL/WebGPU).
  - r187: PMREM صار مبنياً على cube render targets، جودة أعلى وشكل الخامات قد يتغير قليلاً.
  - r186: أُزيل ما بقي من `PCFSoftShadowMap` وصار الاستخدام يطبع تحذيراً (البديل `PCFShadowMap` وهو ناعم الآن)، و`SimplifyModifier` صار فعلياً فوق meshoptimizer و`modify()` أصبح async.
  - r183: `Clock` مهجور، البديل `Timer` (صار في الـcore من r179).
  - r162+ : لا WebGL 1 (WebGL 2 فقط).
- **تأثير الأداء**: three نفسها ليست عنق الزجاجة عادة؛ العدد المهم هو draw calls وعدد الظلال وحجم الخامات. القاعدة التي يتبعها المشروع (كل مجسم <2MB، draw calls <40، خامات 512 WebP+Meshopt) حققت في حارات سوريا 24 draw call.
- **التوافق**: كل المتصفحات الحديثة على الهاتف (WebGL 2). Android على Infinix GT 30 Pro يشتغل WebGL 2 عادي.

### 2.2 @dimforge/rapier3d-compat — 0.21.0
- **الترخيص**: Apache-2.0، من dimforge/rapier (Rust مبني لـWASM). الحزمة ~15MB غير مضغوط (base64 wasm داخلها).
- **سبب الاختيار**: فيزياء جاهزة (rigid bodies، colliders، joints، character controller) بلا كتابة محرك. «compat» يعني التهيئة بـ`await RAPIER.init()` فقط، بلا نشر ملف `.wasm`.
- **التثبيت**: `npm i @dimforge/rapier3d-compat@0.21.0`.
- **الاستخدام** (من التوثيق الرسمي):
  ```js
  import RAPIER from '@dimforge/rapier3d-compat';
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  const ground = world.createCollider(RAPIER.ColliderDesc.cuboid(10, 0.1, 10));
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 1, 0));
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.5, 0.5, 0.5), body);
  // كل إطار: world.step(); ثم قراءة body.translation()
  const { vertices, colors } = world.debugRender(); // لرسم أشكال التصحيح
  ```
- **بدائل/مقارنة**: `@dimforge/rapier3d@0.21.0` (5MB، wasm خارجي، يحتاج إعداد Vite)، أو cannon-es/ammo (أقدم وأثقل)، أو بلا محرك للعبة ورق. **الاختيار: compat للسرعة والوضوح، وننتقل لغير-compat إذا صار حجم الحزمة عائقاً.**
- **تأثير الأداء**: step ثقيل نسبياً؛ خطوة الفيزياء 60Hz فقط للاعبين القريبين، ولا تحاكِ 100 لاعب إلا بشبكة/نطاق. `debugRender` للتطوير فقط.
- **التوافق**: WASM مدعوم على كل متصفحات الهاتف الحديثة.

### 2.3 GLTFLoader + AnimationMixer (داخل three/addons، بلا حزمة خارجية)
- **سبب الاختيار**: glTF 2.0 هو المعيار الصغير الفعلي لـKhronos، والـ`GLTFLoader` يدعم إضافات مدمجة: `KHR_meshopt_compression` (عبر `MeshoptDecoder`)، `KHR_draco_mesh_compression` (عبر `DRACOLoader` + مجلد `draco/` في addons)، `EXT_texture_webp`، `KHR_texture_basisu` (KTX2). لا نحتاج مكتبة أنيميشن أخرى.
- **الاستخدام (أنيميشن)**:
  ```js
  const mixer = new THREE.AnimationMixer(gltf.scene);
  const idle = mixer.clipAction(THREE.AnimationClip.findByName(gltf.animations, 'Idle'));
  idle.play();
  // في الحلقة: mixer.update(delta);  // delta من Timer أو performance.now
  ```
- **ملاحظة r188**: `AnimationMixer.setTime()` تحسّن و`AnimationUtils` إصلاحات.
- **تأثير الأداء**: عدد العظام (bones) و`SkinnedMesh` أثقل من mesh عادي؛ استخدم `SkeletonUtils.clone` لتكرار شخصية بعظامها، وقلّل الـmorph targets.

### 2.4 postprocessing (pmndrs) — 6.39.6
- **الترخيص**: Zlib، خامة `three >= 0.168.0 < 0.188.0` (مهم: يمنعنا من 0.188 حالياً).
- **سبب الاختيار**: EffectComposer أغنى وأسرع على الموبايل من EffectComposer الافتراضي في addons (passes مدمجة مثل Bloom/SMAA/DOF)، ومع ذلك خفيف عند نصف الدقة.
- **الاستخدام**:
  ```js
  import { EffectComposer, RenderPass, BloomEffect, SMAAEffect, EffectPass } from 'postprocessing';
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new EffectPass(camera, new BloomEffect({ mipmapBlur: true }), new SMAAEffect()));
  // في الحلقة: composer.render(delta);
  ```
- **بديل**: `three/addons/postprocessing/EffectComposer + OutputPass` (بلا تبعية، لكن مع r188 اختفت passes كثيرة منه). **الاختيار: pmndrs، مع رفع الحذر إن ارتفع three إلى 0.188 لاحقاً.**
- **تأثير الأداء**: كل pass = render target إضافي. على الموبايل: Bloom + SMAA فقط؛ الـSSAO/DOF pass ممنوعان إلا إذا أثبت اختبار FPS أنهما يتحملان.

### 2.5 @recast-navigation/core + @recast-navigation/three — 0.44.0
- **الترخيص**: MIT، WASM (Recast Navigation) عبر `@recast-navigation/wasm@0.44.0`؛ الحزمة core 180KB غير مضغوط.
- **سبب الاختيار**: توليد navmesh من هندسة المستوى (`threeToSoloNavMesh`...) + A* + crowd (تعدد وكلاء)؛ فيها مساعدة `three` جاهزة للرسم والتتبّع.
- **بديل**: `three-pathfinding@1.3.0` (MIT، pure JS، 368KB): أسرع دمج وأخف لكن يحتاج navmesh جاهزاً مُصدَّراً مسبقاً ولا يولّد navmesh وقت التشغيل. **الاختيار: recast-navigation للتوليد وقت التشغيل؛ three-pathfinding خيار احتياطي خفيف لو المستوى ثابت.**
- **تأثير الأداء**: التوليد (bake) يجب أن يتم مرة واحدة عند تحميل الخريطة (أو مسبقاً في CI) لا كل إطار؛ التتبّع نفسه رخيص.

### 2.6 three-mesh-bvh — 0.10.1
- **الترخيص**: MIT؛ peer `three >= 0.159.0` (متوافق مع 0.187).
- **سبب الاختيار**: التصويب/الأشعة/الفحص ضد مستوى به عشرات آلاف المثلثات يصبح أسرع بمراتب بدل `Raycaster` عادي.
- **الاستخدام**: `mesh.geometry.boundsTree = new MeshBVH(geometry)` ثم `raycaster.firstHitOnly = true`.
- **تأثير الأداء**: يضيف ذاكرة (BVH) عند تحميل الـgeometry؛ استخدم `MeshBVH.serialize/deserialize` إن تكرر الاستخدام.

### 2.7 meshoptimizer 1.3.0 + @gltf-transform/cli 4.5.1
- **الترخيص**: MIT للاثنين. `@gltf-transform/cli` يشمل dependencies ثقيلة (`sharp ~0.35.3` للصور، `meshoptimizer ~1.2.0`، `draco3dgltf ~1.5.7`) لذلك **dev/CI فقط**، ولا يدخل حزمة الموبايل.
- **السبب**: نفس مسار حارات سوريا الحالي (`dedup → flatten/join → weld/simplify → resize 512 → webp q80 → prune → meshopt`) هو أسرع طريق لخفض الحجم والـdraw calls. `meshoptimizer@1.3.0` npm للـencoder/decoder/simplifier في scripts المخصصة.
- **قراءة/فكّ الضغط في المتصفح**: `MeshoptDecoder` من addons three (29KB) بدل حزمة meshoptimizer كاملة.
- **Draco**: `draco3d@1.5.9` (Apache-2.0) بديل ضغط؛ لكن الـMeshopt يعطي فكاً أسرع وأخف على الموبايل عادة، وthree at r187 يدعم الاثنين. **الاختيار: Meshopt أولاً؛ Draco فقط إذا مصدر الأصل يأتي مضغوطاً به.**

### 2.8 Vite — 8.4.6
- **الترخيص**: MIT؛ engines `node ^20.19.0 || >=22.12.0` (متوافق مع node 24.14 عندنا).
- **ملاحظة**: `client/package.json` في jokerna على `vite ^6.0.3`؛ ترقية Vite إلى 8 قرار منفصل. المشروع الـ3D الجديد يبدأ بـ8.4.6. Vite 8 مبني على rolldown.
- **الاستخدام**: `npm create vite@latest` ثم `npm i three@0.187.0` إلخ. لا plugin خاص بthree مطلوب.

### 2.9 Web Audio API + THREE.Audio (مدمج)
- **السبب**: بلا تبعية. `THREE.AudioListener` على الكاميرا + `THREE.PositionalAudio` للأصوات المكانية (طلقات، خطوات) + `AudioContext` أصلي للموسيقى والأصوات الواجهة.
- **قواعد عملية**: المتصفحات تمنع تشغيل الصوت قبل لمسة المستخدم؛ أنشئ/استأنف `AudioContext` على أول `pointerdown`. لا تخلق `AudioContext` جديداً لكل صوت؛ `decodeAudioData` مرة واحدة و`AudioBufferSourceNode` للنسخ.

### 2.10 stats.js 0.17.0 و lil-gui 0.21.0 (أدوات dev)
- `three/addons/libs/stats.module.js` موجود داخل three (3.5KB) فيغني عن حزمة stats.js.
- `lil-gui` للضبط فقط (مثلثات، ظلال، ضباب) ويُحذف من bundle الإنتاج. three addons فيه `lil-gui.module.min.js` أيضاً.

---

## 3) مفهوم/مفهوم: الخلاصة العملية

### 3.1 PBR
- استخدم `MeshStandardMaterial` (أو `MeshPhysicalMaterial` للزجاج/الطلاء) مع `metalness` و`roughness` وخامات `albedo/normal/AO/roughness-metalness` من ambientCG/Poly Haven.
- r188: الأضواء المحيطة/النصفية صارت تضيف انعكاساً فعلياً على المعادن، والـAO صار multi-bounce (أخفّ على الأسطح المعدنية). لا ترفع `aoMapIntensity` فوق 1.
- `colorSpace`: خامات الألوان `SRGBColorSpace` وخرائط البيانات (normal/roughness) تبقى `NoColorSpace`. يكفلها GLTFLoader تلقائياً لملفات glTF.

### 3.2 Shadow Mapping
- `renderer.shadowMap.enabled = true` مع `PCFShadowMap` (في r182+ `PCFSoftShadowMap` مهجور وr186 أزال ما بقي منه؛ `PCFShadowMap` هو الناعم الآن). `VSMShadowMap` خيار لكن أثقل.
- الأهم على الموبايل: **map size 1024 أو 2048 فقط**، وshadow camera tight حول اللاعب/المنطقة (قيمة `d` صغيرة عشان دقة الظل)، وعدد الأضواء التي ترمي ظل 1 (DirectionalLight للشمس)، وتُطفئ الظلال للأجسام الصغيرة.
- بطّئ تحديث الظل: `light.shadow.autoUpdate = false` ثم `needsUpdate = true` كل كم إطار لو المشهد ساكن نسبياً.

### 3.3 Environment Mapping / PMREM
- `PMREMGenerator.fromEquirectangular(hdrTexture.texture)` ثم `scene.environment = envMap.texture`. يعطي إضاءة/انعكاس واقعية بلا أضواء كثيرة.
- r187: PMREM على cube render targets، جودة أعلى. استخدم `scene.environmentIntensity` للتحكم العام بدل تعديل كل مادة.
- رخّص: `.hdr` من Poly Haven بحد 1k/2k وضعه في مشروعك (بلا hotlink وقت التشغيل).

### 3.4 InstancedMesh
- لأي شيء متكرر (نخل، أعمدة، حجارة، رصاص): `new THREE.InstancedMesh(geo, mat, count)` + `setMatrixAt(i, matrix)` + `instanceMatrix.needsUpdate = true`.
- من r151 `InstancedMesh.frustumCulled` يعمل ويحتاج `computeBoundingSphere()` بعد تحريك الـinstances (Migration Guide).
- `setColorAt` للألوان المختلفة بلا مواد إضافية. `count` قابل للتصغير وقت التشغيل لإخفاء الأجزاء غير المستخدمة.

### 3.5 LOD
- `new THREE.LOD()` + `addLevel(obj, distance)`. اصنع 2-3 مستويات (مثلاً 100%، 40%، 10% مثلثات) عبر `meshoptimizer.simplify` أو `gltf-transform simplify`.
- r188 أضاف `transition` (crossfade عبر TSL/WebGPU) لتجنّب «قفزة» التبديل.

### 3.6 Frustum Culling
- مدمج في `WebGLRenderer` لكل `Mesh` له `boundingSphere` صحيح. المشكلة الشائعة: `boundingSphere` قديمة بعد تحريك/تحجيم الهندسة أو استخدام InstancedMesh؛ الحل `geometry.computeBoundingSphere()` / `mesh.computeBoundingSphere()` عند التغيير.
- `object.matrixAutoUpdate = false` للأجسام الثابتة (مع تحديث `matrixWorldNeedsUpdate` عند التحريك، ملاحظة r185).

### 3.7 GPU profiling
- `renderer.info`: `render.calls`، `render.triangles`، `memory.geometries`، `memory.textures` (r188 يضيف تتبّع من أنشأ الموارد). اطبعه في شاشة debug.
- `stats.js` لـFPS/ms. `stats-gl` (اختياري، يُستخدم في drei) لقياس GPU أدقّ على المتصفحات التي تدعم `EXT_disjoint_timer_query`.
- Chrome DevTools > Performance/WebGL + `chrome://tracing`؛ لكن على CI أو SwiftShader الأرقام **ليست** ممثلة للهاتف (في حارات سوريا: low=8، medium=2، high=2 على SwiftShader).
- القاعدة: **عدد draw calls < 40** هو المقياس العملي على موبايل متوسط (تحقق منه في manifest).

### 3.8 Memory optimization
- حذف موارد تفكّك: `geometry.dispose()`، `material.dispose()`، `texture.dispose()`، `renderer.dispose()`؛ `SkeletonUtils.clone` لا ينسخ الـgeometry لكن انتبه للـmaterial/texture المشتركة عند الحذف.
- ضغط الخامات: خامات 512 WebP q80 (كما في pipeline حارات سوريا) أو KTX2/Basis إن أردت GPU compressed؛ الصيغة المقدّرة للذاكرة: `العرض × الطول × 4 بايت × 1.33 (mipmaps)` = 512² ≈ 1.4MB. عشر خامات 512 ≈ 14MB مقابل 1024² ≈ 56MB.
- قلّل `renderer.setPixelRatio(Math.min(devicePixelRatio, 2))` (على الأجهزة ذات DPR عالٍ خفض أكثر في وضع الأداء).
- `InstancedMesh` ودمج أجزاء المجسم الواحد بنفس الخامة (`join`) يقلّلان الذاكرة وdraw calls معاً.

---

## 4) الأصول: مصادر ورخص

| المصدر | الرخصة | الاستخدام | ملاحظة |
|---|---|---|---|
| Poly Haven (polyhaven.com) | CC0 | HDRIs، خامات PBR، مجسمات مختارة | الأنسب للإضاءة والبيئة |
| ambientCG (ambientcg.com) | CC0 | خامات PBR (طوب، رمل، خشب) | ممتاز للمباني الشامية |
| Sketchfab | حسب الأصل: CC0 / CC BY 4.0 / CC BY-NC وغيره | مجسمات/شخصيات | **يجب قراءة رخصة كل مجسم**؛ ممنوع NC/ND للاستعمال التجاري |
| vinish.dev (مثل Desert Soldier) | CC BY 4.0 | soldier rigged | يُذكر صاحب العمل في CREDITS.md |
| mint.gg | CC0 (مُتحقَّق منه لمجسمات سابقة) | سيارات/بيوت/نخل | |
| soldier-cole | يُفحص لكل أصل | شخصيات | |
| Kenney / Poly Pizza / Quaternius / BoxGeometry | CC0 (بعض) | **مرفوضة لألعاب محمد** بقاعدة «Semi-Realistic PBR وممنوع الكرتوني/البدائي»؛ مسموحة فقط لنماذج أولية/واجهات | القاعدة من محمد، ليست رخصة |

**قواعد إلزامية للأصول:**
1. كل أصل جديد = سطر في `CREDITS.md` (الاسم، الرابط، المؤلف، الرخصة) + الرابط المباشر داخل `assets.json`.
2. لا أصل «رخصة غير محددة»، ولا CC-BY-NC، ولا «مجاني للاستخدام الشخصي».
3. رخصة CC BY تتطلب إسناداً ظاهراً: نجعله في CREDITS.md + شاشة «About» اللعبة.
4. تحقق من الرخصة وقت التنزيل، لا بعد الدمج (كما حدث مع AK القديم).

---

## 5) الاختبار المعزول (ما تم فعلاً وما لم يتم)

### ما تم (أوفلاين، قابل للتكرار)
```
node docs/rnd-toolkit/verify-compat.mjs
```
يفحص `docs/rnd-toolkit/package.json` مقابل بيانات npm الرسمية في `candidates.json`:
- يتحقق أن كل `peerDependencies` لكل حزمة مثبّتة يرضى النسخة المثبّتة للـpeer (يحاكي npm دون إنترنت).
- يكتب `lock-snapshot.json` (tarball + integrity لكل حزمة = ما يساوي `package-lock` مصغّر).
- **النتيجة الأخيرة (compat-report.txt): ALL PASS** على node v24.14.0 لـ15 حزمة.
- يُظهر أيضاً لماذا رُفض كل بديل (مثلاً `postprocessing@6.39.6 peer three <0.188.0` مع 0.187.0 = PASS، ومع 0.188.0 = CONFLICT).

### ما لم يتم (وسببه)
- **`npm install` فعلي وتشغيل three في متصفح**: bash بلا إنترنت. لا `node_modules` محلياً.
- **اختبار FPS على GPU حقيقي**: لا GPU، ولا جهاز.

### خطة الاختبار المعزول قبل أي دمج (كل حزمة في `sandbox/<name>/` منفصل)
1. `mkdir -p sandbox/three && cd sandbox/three && npm init -y && npm i three@0.187.0 vite@8.4.6` ثم `index.html` فيه `new WebGLRenderer()` + مكعب دوّار + `renderer.info` مطبوع + استيراد `MeshoptDecoder` و`GLTFLoader` (اختبار الاستيراد فقط).
2. `sandbox/rapier`: `await RAPIER.init()`، صندوق يسقط على أرض، `world.step()` 60 مرة، طباعة `translation()` (يتحقق أن الـWASM يعمل على GitHub Pages بلا إعداد).
3. `sandbox/recast`: `threeToSoloNavMesh` على أرضية + حائط، مسار واحد، طباعة `path.length`. قياس وقت الـbake (يجب أن يكون < 200ms لمستوى عادي).
4. `sandbox/postprocessing`: `EffectComposer + Bloom + SMAA` على مكعب، مقارنة `renderer.info.render.calls` مع/بدون composer؛ يجب ألا تتضاعف calls أكثر من ×2.
5. `sandbox/gltf`: تحميل GLB المحسّن (`ak47.glb`) مع `MeshoptDecoder` + `Geometry.boundsTree` عبر `three-mesh-bvh`؛ قياس `raycaster` قبل/بعد BVH.
6. **CI**: نسخ نفس الخطوات في GitHub Actions (كما في حارات سوريا: `puppeteer-core + SwiftShader`) لتسجيل FPS نسبي و`test_report.json` لكل sandbox.
7. قاعدة القبول: يُدمج المرشح في المشروع فقط إذا **مرت كل خطواته** و`compat-report` ALL PASS.

---

## 6) تثبيت سريع للتفعيل لاحقاً (على جهاز فيه إنترنت أو GitHub Actions)

```bash
# في مجلد المشروع الجديد (وليس tmp/jokerna إلا لقرار منفصل)
cp docs/rnd-toolkit/package.json ./package.json
npm install
# أو باستخدام lock-snapshot.json كمرجع للتحقق من نفس الإصدارات بالضبط
```
لا تنس: `three@0.187.0` مثبّت بدقة (بلا `^`) عمداً حتى لا يقفز npm إلى 0.188.0 ويكسر `postprocessing`.

---

## 7) المصادر (مقروءة 2026-12-29)

- npm registry metadata: `https://registry.npmjs.org/<pkg>/latest` و`/three/0.187.0` و`/types/three/0.187.0` (أرقام الإصدارات، الرخص، peer deps، tarball/integrity، أحجام الحزم).
- three.js releases: https://github.com/mrdoob/three.js/releases (r188 صدر 21 Dec 2026، r187 صدر 30 Oct 2026، r186، r185...).
- three.js Migration Guide: https://github.com/mrdoob/three.js/wiki/Migration-Guide (r187→r188 وما قبلها؛ إزالة SSAO/GTAO/SSRPass، تغيير AO والإضاءة المحيطة، إزالة PCFSoftShadowMap، هجر Clock، LOD transition).
- وجود addons في r187: mrdoob/three.js @ref r187، المسار `examples/jsm/libs` (meshopt_decoder, draco, basis, stats, lil-gui, fflate, ktx-parse).
- Rapier JS getting started: https://rapier.rs/docs/user_guides/javascript/getting_started_js/ (تهيئة compat، `world.step()`، `debugRender()`).
- glTF-Transform: https://gltf-transform.dev/ (CLI، functions، extensions) وnpm metadata 4.5.1.
- Recast Navigation JS: https://github.com/isaac-mason/recast-navigation-js (0.44.0).
- Web Audio: https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API (مرجع عام).
- أنماط/أرقام أداء فعلية للمقارنة: `tmp/harat-syria/PROGRESS.md` (24 draw call، 1.53MB مجموع الأصول، خامات 512 WebP، SwiftShader FPS).

---

## 8) مفتوح / يحتاج خطوة

- **اختبار التشغيل الحقيقي لكل sandbox** أعلاه يحتاج إنترنت (GitHub Actions يحلّها). لم يُنفَّذ بعد.
- **قرار**: هل نرقّي three إلى 0.188.0 لاحقاً؟ يحتاج إما انتظار `postprocessing` يرفع حد `three` أو التحول إلى `WebGPURenderer` (وقتها يختفي سبب التثبيت على 0.187 ويفتح GTAONode/SSAONode).
- **قرار**: هل نبدأ مشروع 3D جديد في ريبو مستقل أم داخل `jokerna`؟ التوثيق وضع هنا (`docs/`) لأن jokerna هو الريبو الفعّال حالياً، والملفات `docs/rnd-toolkit/*` تبقى صالحة لأي مشروع.
- **لا `package-lock.json` رسمي من npm** حتى تنفّذ `npm install`؛ البديل `lock-snapshot.json` فيه نفس resolved + integrity.
