import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './styles.css';
import './styles-v04.css';
import './styles-v05.css';
import './styles-v06.css';
import './styles-v07.css';
import { applyCatalogPatches } from './data/estimation-catalog.ts';
import { applyLeekhaCatalogPatch } from './data/leekha-catalog.ts';
import { applyFourHundredCatalogPatch } from './data/fourhundred-catalog.ts';

// بطاقة استيميشن الجاهزة قبل أول رسم
applyCatalogPatches();
applyLeekhaCatalogPatch();
applyFourHundredCatalogPatch();

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// PWA service worker (static preview works offline once loaded).
// نسخة الـsw مربوطة بستامب البناء + تحديث فوري، عشان أي نسخة جديدة تطلع للمستخدم بسرعة.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    const swUrl = `./sw.js?v=${typeof __BUILD_STAMP__ !== 'undefined' ? __BUILD_STAMP__ : Date.now().toString(36)}`;
    navigator.serviceWorker
      .register(swUrl, { updateViaCache: 'none' })
      .then((reg) => {
        void reg.update().catch(() => undefined);
      })
      .catch(() => {
        /* offline cache is a bonus, never a blocker */
      });
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloaded) return;
      reloaded = true;
      // ما نعمل reload إلا إذا كان في تحكم قديم (تحديث نسخة) — أول زيارة بلا reload
      if (navigator.serviceWorker.controller) window.location.reload();
    });
  });
}
