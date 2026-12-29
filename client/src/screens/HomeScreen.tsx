import { useState } from 'react';
import { useApp } from '../state/app.tsx';
import { DEMO_ACTIVITY, DEMO_EVENTS, DEMO_FRIENDS, DEMO_MISSIONS } from '../data/demo.ts';
import { GAMES, POPULAR_GAMES, getGame } from '../data/games.ts';
import { Avatar, GameArt, Logo } from '../ui/Art.tsx';
import { DemoTag, Icon, Modal, ProgressBar, SectionHeader } from '../ui/kit.tsx';
import { sfx } from '../lib/sfx.ts';
import { toast } from '../lib/toast.ts';

export function HomeScreen() {
  const { data, go, updateProfile } = useApp();
  const [joinOpen, setJoinOpen] = useState(false);
  const [code, setCode] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);

  const profile = data.profile;
  const friends = DEMO_FRIENDS.filter((f) => data.friends.includes(f.id) && f.online);
  const recentGames = data.recent.map((id) => getGame(id)).filter((g) => !!g);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'صباح الخير' : hour < 18 ? 'مساء النور' : 'مساء الخير';

  const quick = [
    { key: 'quick', icon: 'bolt', title: 'لعب سريع', sub: 'طرنيب ضد ٣ بوتات', action: () => { sfx.tap(); go({ name: 'table', gameId: 'tarneeb', variantId: 'classic', mode: 'solo' }); } },
    { key: 'friends', icon: 'friends', title: 'مع الأصدقاء', sub: 'أنشئ غرفة وادعُ', action: () => { sfx.tap(); go({ name: 'party', gameId: 'tarneeb' }); } },
    { key: 'create', icon: 'plus', title: 'إنشاء غرفة', sub: 'رمز دعوة خاص', action: () => { sfx.tap(); go({ name: 'party', gameId: 'tarneeb' }); } },
    { key: 'join', icon: 'lock', title: 'انضمام برمز', sub: 'عندك رمز؟', action: () => { sfx.tap(); setJoinOpen(true); } },
  ];

  const submitCode = () => {
    const c = code.trim().toUpperCase();
    if (c.length < 4) {
      toast('الرمز قصير — اكتب ٦ أحرف', 'warn');
      return;
    }
    setJoinOpen(false);
    setCode('');
    go({ name: 'party', gameId: 'tarneeb', code: c });
  };

  return (
    <div className="screen home">
      <header className="home-top">
        <div className="home-brand">
          <Logo size={38} withText />
        </div>
        <div className="home-top-actions">
          <span className="wallet-pill" title="دنانير ذهبية (تجريبي)">
            <Icon name="coin" size={16} />
            {profile.coins}
          </span>
          <span className="wallet-pill wallet-gem" title="ياقوت (تجريبي)">
            <Icon name="gem" size={16} />
            {profile.gems}
          </span>
          <button type="button" className="icon-btn" aria-label="الإشعارات" onClick={() => setNotifOpen(true)}>
            <Icon name="info" />
            <span className="dot" />
          </button>
        </div>
      </header>

      <button type="button" className="profile-hero" onClick={() => go({ name: 'profile' })}>
        <span className="profile-hero-glow" aria-hidden="true" />
        <Avatar name={profile.name} size={62} ring />
        <span className="profile-hero-text">
          <b>{greeting}، {profile.name}</b>
          <i>
            المستوى {profile.level} · {profile.isGuest ? 'حساب ضيف (تجريبي)' : profile.handle}
          </i>
          <span className="xp-row">
            <ProgressBar value={profile.xp} max={profile.xpNext} />
            <em>{profile.xp}/{profile.xpNext} XP</em>
          </span>
        </span>
        <Icon name="chev" size={18} />
      </button>

      <div className="quick-grid">
        {quick.map((q) => (
          <button key={q.key} type="button" className={`quick-tile quick-${q.key}`} onClick={q.action}>
            <span className="quick-icon">
              <Icon name={q.icon} size={22} />
            </span>
            <b>{q.title}</b>
            <i>{q.sub}</i>
          </button>
        ))}
      </div>

      <section className="section">
        <SectionHeader title="أصدقاء متصلون" tag="تجريبي" action="كل الأصدقاء" onAction={() => go({ name: 'friends' })} />
        {friends.length === 0 ? (
          <div className="empty-line">ما في أصدقاء متصلين هلق — ادعُ حدا من صفحة الأصدقاء.</div>
        ) : (
          <div className="friends-strip">
            {friends.map((f) => (
              <button key={f.id} type="button" className="friend-chip" onClick={() => go({ name: 'party', gameId: 'tarneeb', inviteName: f.name })}>
                <Avatar name={f.name} size={46} online />
                <b>{f.name}</b>
                <i>ادعُ</i>
              </button>
            ))}
            <button type="button" className="friend-chip friend-add" onClick={() => go({ name: 'friends' })}>
              <span className="friend-add-icon">
                <Icon name="plus" />
              </span>
              <b>إضافة</b>
              <i>صديق</i>
            </button>
          </div>
        )}
      </section>

      {recentGames.length > 0 && (
        <section className="section">
          <SectionHeader title="لعبتها مؤخراً" />
          <div className="h-scroll">
            {recentGames.map((g) => (
              <button key={g.id} type="button" className="recent-card" onClick={() => go({ name: 'game', id: g.id })}>
                <span className="recent-art">
                  <GameArt game={g} size={64} />
                </span>
                <span className="recent-text">
                  <b>{g.name}</b>
                  <i>{g.players}</i>
                </span>
                <Icon name="play" size={18} />
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="section">
        <SectionHeader title="الأكثر شعبية" action="المكتبة" onAction={() => go({ name: 'library', cat: 'all' })} />
        <div className="h-scroll game-rail">
          {POPULAR_GAMES.slice(0, 6).map((g) => (
            <button key={g.id} type="button" className="game-card" onClick={() => go({ name: 'game', id: g.id })}>
              <span className="game-card-art">
                <GameArt game={g} size={168} />
                {g.status === 'soon' && <span className="soon-badge">قريباً</span>}
              </span>
              <span className="game-card-body">
                <b>{g.name}</b>
                <i>{g.tagline}</i>
                <span className="game-card-meta">
                  <em>{g.players}</em>
                  <em className="rating">★ {Math.round(g.popularity) / 20}</em>
                </span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="section">
        <SectionHeader title="أحداث وبطولات" tag="تجريبي" action="الكل" onAction={() => go({ name: 'events' })} />
        <div className="h-scroll">
          {DEMO_EVENTS.map((ev) => (
            <button key={ev.id} type="button" className="event-card" style={{ background: `linear-gradient(135deg, ${ev.accent[0]}, ${ev.accent[1]})` }} onClick={() => go({ name: 'events' })}>
              <span className="event-status">{ev.status === 'open' ? 'التسجيل مفتوح' : ev.status === 'live' ? 'مباشر' : 'قريباً'}</span>
              <b>{ev.title}</b>
              <i>{ev.game} · {ev.startsAt}</i>
              <span className="event-prize">
                <Icon name="trophy" size={16} />
                {ev.prize}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="section">
        <SectionHeader title="مهام اليوم" tag="تجريبي" action="الكل" onAction={() => go({ name: 'missions' })} />
        <div className="mission-list">
          {DEMO_MISSIONS.map((m) => (
            <div key={m.id} className="mission-row">
              <div className="mission-top">
                <b>{m.title}</b>
                <span className="mission-reward">
                  <Icon name="coin" size={14} />
                  {m.reward}
                </span>
              </div>
              <ProgressBar value={m.progress} max={m.target} tone="blue" />
              <em>{m.progress}/{m.target}</em>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <SectionHeader title="آخر النشاطات" tag="تجريبي" />
        <ul className="activity-list">
          {DEMO_ACTIVITY.map((a) => (
            <li key={a.id}>
              <span className="activity-dot" />
              <span>{a.text}</span>
              <em>{a.time}</em>
            </li>
          ))}
        </ul>
      </section>

      <footer className="home-foot">
        <span>JOKERNA · جوكرنا</span>
        <span>نسخة 0.2 — معاينة</span>
      </footer>

      <Modal open={joinOpen} onClose={() => setJoinOpen(false)} kicker="غرفة خاصة" title="انضم برمز الغرفة">
        <p className="modal-sub">اكتب رمز الدعوة اللي وصلك من صاحب الغرفة.</p>
        <input
          className="input code-input"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
          placeholder="ABC123"
          inputMode="text"
          autoCapitalize="characters"
          dir="ltr"
        />
        <div className="modal-actions">
          <button type="button" className="btn btn-gold" onClick={submitCode}>انضمام</button>
          <button type="button" className="btn btn-ghost" onClick={() => setJoinOpen(false)}>إلغاء</button>
        </div>
        <p className="modal-note">ملاحظة: الغرف الجماعية الحقيقية بتحتاج السيرفر (الخطوة الجاية) — هلق الغرفة بتفتح تجريبياً بالبوتات.</p>
      </Modal>

      <Modal open={notifOpen} onClose={() => setNotifOpen(false)} kicker="إشعارات" title="ما في جديد">
        <p className="modal-sub">الإشعارات الحقيقية بتوصل أول ما تنربط الحسابات.</p>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={() => setNotifOpen(false)}>تم</button>
        </div>
      </Modal>
    </div>
  );
}

export function gameCount(): number {
  return GAMES.length;
}
