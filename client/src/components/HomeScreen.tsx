import { useState } from 'react';
import { VARIANTS, type TarneebVariant } from '@shared/index.ts';
import { Logo } from './Logo.tsx';
import { MiniHand } from './Modals.tsx';

interface HomeProps {
  variantId: string;
  onSelectVariant: (id: string) => void;
  onStart: () => void;
}

const RULES = [
  { t: '٤ لاعبين وفريقين', d: 'أنت وشريكك (قبالك) ضد خصمين. كل واحد بياخد ١٣ ورقة.' },
  { t: 'المزايدة', d: 'من ٧ أكلات وطالع. آخر مزايدة أعلى بتاخد الطلب، وأصحابها بيحددوا الحكم.' },
  { t: 'الحكم والأكلات', d: 'لازم تتبع اللون المطلوب إذا عندك منه. أعلى ورقة باللون المطلوب أو الحكم بتاخد الكبّوس.' },
  { t: 'النقاط', d: 'نجحت الطلب؟ بتاخدوا عدد الأكلات اللي كسبتوها. فشل؟ الخصم بياخد ١٣ نقطة. الهدف ٤١.' },
];

export function HomeScreen({ variantId, onSelectVariant, onStart }: HomeProps) {
  const [showRules, setShowRules] = useState(false);
  const variants = Object.values(VARIANTS) as TarneebVariant[];

  return (
    <div className="home-screen">
      <header className="home-hero">
        <Logo size={74} />
        <p className="home-tagline">طرنيب عربي أصيل — لعبة ورق، فريقين، وحكم واحد</p>
        <MiniHand />
      </header>

      <section className="panel">
        <h2 className="panel-title">اختر النمط</h2>
        <div className="variant-list" role="radiogroup" aria-label="نمط اللعبة">
          {variants.map((v) => (
            <button
              key={v.id}
              type="button"
              role="radio"
              aria-checked={v.id === variantId}
              className={`variant-chip ${v.id === variantId ? 'active' : ''}`}
              onClick={() => onSelectVariant(v.id)}
            >
              <span className="variant-name">{v.nameAr}</span>
              <span className="variant-meta">
                حتى {v.targetScore} نقطة{v.allowNoTrump ? ' · بلا حكم' : ''}
              </span>
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-gold btn-big" onClick={onStart}>
          ابدأ اللعب مع البوتات
        </button>
        <p className="hint">بدون تسجيل وبدون إنترنت — البوتات تلعب على جهازك.</p>
      </section>

      <section className="panel panel-online">
        <div className="online-head">
          <span className="badge-soon">قريباً</span>
          <h2 className="panel-title">لعب أونلاين مع الأصدقاء</h2>
        </div>
        <p className="online-text">
          سيرفر اللعب الجماعي (غرف Colyseus) جاهز بالكود، بس لسا ما مربوط باستضافة — لهيك هالنسخة بتلعب محلياً ضد ٣ بوتات فقط. أول ما يتفعّل السيرفر بتفتح غرف ٤ لاعبين مع كود دعوة.
        </p>
      </section>

      <section className="panel">
        <button
          type="button"
          className="rules-toggle"
          aria-expanded={showRules}
          onClick={() => setShowRules((s) => !s)}
        >
          <span>قوانين الطرنيب بسرعة</span>
          <span className={`chev ${showRules ? 'open' : ''}`}>⌄</span>
        </button>
        {showRules && (
          <ul className="rules-list">
            {RULES.map((r) => (
              <li key={r.t}>
                <b>{r.t}</b>
                <span>{r.d}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <footer className="home-footer">
        <span>JOKERNA · جوكرنا</span>
        <span>v0.1 — المرحلة الأولى</span>
      </footer>
    </div>
  );
}
