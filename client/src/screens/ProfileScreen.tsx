import { useState } from 'react';
import { useApp } from '../state/app.tsx';
import { Avatar } from '../ui/Art.tsx';
import { DemoTag, Icon, ProgressBar, SectionHeader, Toggle } from '../ui/kit.tsx';
import { toast } from '../lib/toast.ts';
import { sfx } from '../lib/sfx.ts';

const BADGES = [
  { id: 'b1', name: 'أول جولة', need: 'العب أول جولة', got: true },
  { id: 'b2', name: 'مزايد جسور', need: 'نادي ٩ أو أكثر', got: false },
  { id: 'b3', name: 'شريك وفي', need: 'العب ٥ جولات مع نفس الشريك', got: false },
  { id: 'b4', name: 'ملك الكبة', need: 'فز بجولة بلا خسارة أكلات', got: false },
];

export function ProfileScreen() {
  const { data, updateProfile, updateSettings, go } = useApp();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(data.profile.name);
  const p = data.profile;
  const winRate = data.matchesPlayed > 0 ? Math.round((data.wins / data.matchesPlayed) * 100) : 0;

  const save = () => {
    const clean = name.trim().slice(0, 18);
    if (clean.length < 2) {
      toast('الاسم قصير كتير', 'warn');
      return;
    }
    updateProfile({ name: clean });
    setEditing(false);
    sfx.tap();
    toast('الاسم انحفظ على هالجهاز', 'good');
  };

  return (
    <div className="screen profile">
      <header className="profile-banner">
        <span className="profile-banner-glow" aria-hidden="true" />
        <Avatar name={p.name} size={86} ring />
        <div className="profile-banner-text">
          {editing ? (
            <div className="name-edit">
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={18} placeholder="اسمك" aria-label="اسمك" />
              <button type="button" className="btn btn-gold btn-sm" onClick={save}>حفظ</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setEditing(false); setName(p.name); }}>إلغاء</button>
            </div>
          ) : (
            <>
              <h1>
                {p.name}
                <button type="button" className="edit-btn" onClick={() => setEditing(true)} aria-label="تعديل الاسم">
                  <Icon name="settings" size={15} />
                </button>
              </h1>
              <p>{p.isGuest ? 'حساب ضيف — محفوظ على هالجهاز فقط' : `@${p.handle}`}</p>
            </>
          )}
          <div className="profile-level">
            <span>المستوى {p.level}</span>
            <ProgressBar value={p.xp} max={p.xpNext} />
            <em>{p.xp}/{p.xpNext}</em>
          </div>
        </div>
      </header>

      <div className="profile-wallet">
        <button type="button" className="wallet-card" onClick={() => go({ name: 'shop' })}>
          <Icon name="coin" size={20} />
          <b>{p.coins}</b>
          <span>دينار ذهبي <DemoTag text="تجريبي" /></span>
        </button>
        <button type="button" className="wallet-card" onClick={() => go({ name: 'shop' })}>
          <Icon name="gem" size={20} />
          <b>{p.gems}</b>
          <span>ياقوت <DemoTag text="تجريبي" /></span>
        </button>
      </div>

      <section className="section">
        <SectionHeader title="إحصائياتي" tag="محفوظة على الجهاز" />
        <div className="stat-row">
          <div className="stat">
            <span>مباريات</span>
            <b>{data.matchesPlayed}</b>
          </div>
          <div className="stat">
            <span>فوز</span>
            <b>{data.wins}</b>
          </div>
          <div className="stat">
            <span>نسبة الفوز</span>
            <b>{winRate}%</b>
          </div>
        </div>
      </section>

      <section className="section">
        <SectionHeader title="الإنجازات" />
        <div className="badge-grid">
          {BADGES.map((b) => (
            <div key={b.id} className={`badge-card ${b.got ? 'badge-got' : ''}`}>
              <span className="badge-icon">
                <Icon name="trophy" size={20} />
              </span>
              <b>{b.name}</b>
              <i>{b.need}</i>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <SectionHeader title="الإعدادات" />
        <div className="settings-list">
          <div className="setting-row">
            <span>الأصوات</span>
            <Toggle on={data.settings.sound} onChange={(v) => updateSettings({ sound: v })} label="الأصوات" />
          </div>
          <div className="setting-row">
            <span>تقليل الحركة</span>
            <Toggle on={data.settings.reduceMotion} onChange={(v) => updateSettings({ reduceMotion: v })} label="تقليل الحركة" />
          </div>
        </div>
      </section>

      <section className="section">
        <SectionHeader title="الحساب" tag="الخطوة الجاية" />
        <div className="notice">
          <Icon name="info" size={16} />
          <span>تسجيل الدخول الحقيقي (إيميل/جوجل)، حفظ الإحصائيات على السيرفر، والأصدقاء الأدجين بيوصلوا أول ما تنربط قاعدة البيانات والـAPI.</span>
        </div>
      </section>
    </div>
  );
}
