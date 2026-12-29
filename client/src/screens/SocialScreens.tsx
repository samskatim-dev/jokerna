import { useState } from 'react';
import { useApp } from '../state/app.tsx';
import { DEMO_CLUBS, DEMO_FRIENDS, DEMO_LEADERBOARD } from '../data/demo.ts';
import { Avatar } from '../ui/Art.tsx';
import { DemoTag, Icon, SectionHeader } from '../ui/kit.tsx';
import { toast } from '../lib/toast.ts';
import { sfx } from '../lib/sfx.ts';

export function FriendsScreen() {
  const { data, update, go } = useApp();
  const [tab, setTab] = useState<'all' | 'online' | 'add'>('all');
  const [query, setQuery] = useState('');
  const [code, setCode] = useState('');

  const friends = DEMO_FRIENDS.filter((f) => data.friends.includes(f.id));
  const list = friends.filter((f) => (tab === 'online' ? f.online : true)).filter((f) => (query ? f.name.includes(query) || f.handle.includes(query) : true));

  const remove = (id: string, name: string) => {
    update({ friends: data.friends.filter((x) => x !== id) });
    toast(`شلنا ${name} من أصدقائك`, 'info');
  };

  return (
    <div className="screen friends">
      <header className="page-head">
        <h1>الأصدقاء</h1>
        <p>الأصدقاء هلق بيانات تجريبية — الإضافة الحقيقية بتحتاج حسابات.</p>
      </header>

      <div className="chip-row" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'all'} className={`chip ${tab === 'all' ? 'chip-active' : ''}`} onClick={() => setTab('all')}>الكل ({friends.length})</button>
        <button type="button" role="tab" aria-selected={tab === 'online'} className={`chip ${tab === 'online' ? 'chip-active' : ''}`} onClick={() => setTab('online')}>متصلين ({friends.filter((f) => f.online).length})</button>
        <button type="button" role="tab" aria-selected={tab === 'add'} className={`chip ${tab === 'add' ? 'chip-active' : ''}`} onClick={() => setTab('add')}>إضافة</button>
      </div>

      {tab === 'add' ? (
        <div className="add-friend">
          <div className="notice notice-demo">
            <Icon name="info" size={16} />
            <span>إضافة الأصدقاء الحقيقية بتتفعّل مع الحسابات. هلق فيك تجرّب الواجهة.</span>
          </div>
          <div className="search-box">
            <Icon name="search" size={18} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="دور باسم اللاعب أو المعرّف…" aria-label="بحث عن لاعب" />
          </div>
          {query.trim().length > 0 && (
            <div className="friend-list">
              {DEMO_FRIENDS.filter((f) => f.name.includes(query) || f.handle.includes(query)).map((f) => (
                <div key={f.id} className="friend-row">
                  <Avatar name={f.name} size={44} online={f.online} />
                  <div className="friend-row-text">
                    <b>{f.name}</b>
                    <i>@{f.handle} · مستوى {f.level}</i>
                  </div>
                  {data.friends.includes(f.id) ? (
                    <span className="pill pill-ok">صديق</span>
                  ) : (
                    <button type="button" className="btn btn-gold btn-sm" onClick={() => { update({ friends: [...data.friends, f.id] }); sfx.tap(); toast(`أضفنا ${f.name}`, 'good'); }}>
                      إضافة
                    </button>
                  )}
                </div>
              ))}
              {DEMO_FRIENDS.filter((f) => f.name.includes(query) || f.handle.includes(query)).length === 0 && (
                <div className="empty-line">ما لقينا لاعب بهالاسم (البيانات تجريبية).</div>
              )}
            </div>
          )}
          <div className="code-add">
            <span>أو أضف برمز الصديق</span>
            <div className="code-add-row">
              <input className="input code-input" dir="ltr" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 6))} placeholder="FRIEND" />
              <button type="button" className="btn btn-ghost" onClick={() => toast('ما في سيرفر بعد للتحقق من الرمز', 'warn')}>إضافة</button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="search-box">
            <Icon name="search" size={18} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="دور على صديق…" aria-label="بحث" />
          </div>
          <div className="friend-list">
            {list.length === 0 && <div className="empty-line">ما في أصدقاء بهالفئة.</div>}
            {list.map((f) => (
              <div key={f.id} className="friend-row">
                <Avatar name={f.name} size={46} online={f.online} />
                <div className="friend-row-text">
                  <b>{f.name}</b>
                  <i>{f.status} · مستوى {f.level}</i>
                </div>
                <div className="friend-row-actions">
                  <button type="button" className="mini-btn mini-btn-gold" onClick={() => go({ name: 'party', gameId: 'tarneeb', inviteName: f.name })} disabled={!f.online}>
                    ادعُ
                  </button>
                  <button type="button" className="mini-btn" onClick={() => remove(f.id, f.name)}>شيل</button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function ClubsScreen() {
  const { go } = useApp();
  return (
    <div className="screen clubs">
      <header className="page-head">
        <h1>النوادي</h1>
        <p>انضم لنادي، العب مع فريقه، وتنافس على صدارة النوادي.</p>
      </header>
      <div className="notice notice-demo">
        <Icon name="info" size={16} />
        <span>النوادي لسا تجريبية — الإنشاء والانضمام الحقيقي بتحتاج الحسابات والسيرفر.</span>
      </div>

      <div className="club-list">
        {DEMO_CLUBS.map((c) => (
          <div key={c.id} className="club-card" style={{ background: `linear-gradient(135deg, ${c.color[0]}, ${c.color[1]})` }}>
            <span className="club-rank">#{c.rank}</span>
            <div className="club-info">
              <b>{c.name}</b>
              <i>{c.tag} · {c.members} عضو</i>
            </div>
            <button type="button" className="btn btn-gold btn-sm" onClick={() => toast('الانضمام للنوادي بيفتح مع الحسابات', 'info')}>انضم</button>
          </div>
        ))}
      </div>

      <section className="section">
        <SectionHeader title="صدارة النوادي" tag="تجريبي" />
        <ol className="rank-list">
          {DEMO_CLUBS.map((c) => (
            <li key={c.id}>
              <span className="rank-num">{c.rank}</span>
              <b>{c.name}</b>
              <em>{c.members} عضو</em>
            </li>
          ))}
        </ol>
      </section>

      <button type="button" className="btn btn-ghost btn-block" onClick={() => go({ name: 'leaderboard' })}>
        <Icon name="trophy" size={18} />
        صدارة اللاعبين
      </button>
    </div>
  );
}

export function LeaderboardScreen() {
  const { data } = useApp();
  return (
    <div className="screen leaderboard">
      <header className="page-head">
        <h1>صدارة اللاعبين</h1>
        <p>أعلى اللاعبين نقاطاً هالأسبوع <DemoTag text="تجريبي" /></p>
      </header>
      <ol className="rank-list rank-big">
        {DEMO_LEADERBOARD.map((r) => (
          <li key={r.rank}>
            <span className={`rank-num rank-${r.rank}`}>{r.rank}</span>
            <Avatar name={r.name} size={38} />
            <div className="rank-text">
              <b>{r.name}</b>
              <i>مستوى {r.level} · {r.wins} فوز</i>
            </div>
            <em>{r.points} نقطة</em>
          </li>
        ))}
        <li className="rank-you">
          <span className="rank-num">—</span>
          <Avatar name={data.profile.name} size={38} />
          <div className="rank-text">
            <b>{data.profile.name} (أنت)</b>
            <i>مستوى {data.profile.level} · {data.wins} فوز</i>
          </div>
          <em>{data.wins * 100} نقطة</em>
        </li>
      </ol>
    </div>
  );
}
