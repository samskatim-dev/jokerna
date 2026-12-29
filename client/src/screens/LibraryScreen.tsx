import { useMemo, useState } from 'react';
import { useApp } from '../state/app.tsx';
import { CATEGORY_LABELS, GAMES, getGame, type GameCategory } from '../data/games.ts';
import { GameArt } from '../ui/Art.tsx';
import { Icon } from '../ui/kit.tsx';
import { sfx } from '../lib/sfx.ts';

const CATS: (GameCategory | 'all')[] = ['all', 'cards', 'board', 'mind'];

export function LibraryScreen() {
  const { route, go } = useApp();
  const initial = route.name === 'library' && route.cat ? route.cat : 'all';
  const [cat, setCat] = useState<GameCategory | 'all'>(initial);
  const [query, setQuery] = useState('');

  const list = useMemo(() => {
    const q = query.trim();
    return GAMES.filter((g) => (cat === 'all' ? true : g.category === cat)).filter((g) => (q ? g.name.includes(q) || g.nameEn.toLowerCase().includes(q.toLowerCase()) : true));
  }, [cat, query]);

  return (
    <div className="screen library">
      <header className="page-head">
        <h1>مكتبة الألعاب</h1>
        <p>كل الألعاب العربية الكلاسيكية بمكان واحد — المتاح واللي جاي.</p>
      </header>

      <div className="search-box">
        <Icon name="search" size={18} />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="دور على لعبة…" aria-label="بحث" />
      </div>

      <div className="chip-row" role="tablist" aria-label="تصنيفات">
        {CATS.map((c) => (
          <button key={c} type="button" role="tab" aria-selected={cat === c} className={`chip ${cat === c ? 'chip-active' : ''}`} onClick={() => { sfx.tap(); setCat(c); }}>
            {CATEGORY_LABELS[c]}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="empty-state">
          <Icon name="search" size={30} />
          <b>ما لقينا لعبة بهالاسم</b>
          <span>جرّب كلمة تانية أو شوف التصنيفات.</span>
        </div>
      ) : (
        <div className="game-grid">
          {list.map((g) => (
            <button key={g.id} type="button" className="game-tile" onClick={() => go({ name: 'game', id: g.id })}>
              <span className="game-tile-art">
                <GameArt game={g} size={176} />
                {g.status === 'soon' && <span className="soon-badge">قريباً</span>}
                {g.status === 'ready' && <span className="ready-badge">جاهزة للعب</span>}
              </span>
              <span className="game-tile-body">
                <b>{g.name}</b>
                <i>{g.players}</i>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function GameDetailScreen({ id }: { id: string }) {
  const { go, update, data } = useApp();
  const game = getGame(id);

  if (!game) {
    return (
      <div className="screen">
        <div className="empty-state">
          <b>ما في لعبة بهالمعرّف</b>
          <button type="button" className="btn btn-gold" onClick={() => go({ name: 'library', cat: 'all' })}>رجوع للمكتبة</button>
        </div>
      </div>
    );
  }

  const play = (variantId?: string) => {
    sfx.tap();
    update({ recent: [game.id, ...data.recent].filter((v, i, a) => a.indexOf(v) === i).slice(0, 6) });
    if (game.status === 'ready') {
      go({ name: 'table', gameId: game.id, variantId: variantId ?? 'classic', mode: 'solo' });
    }
  };

  return (
    <div className="screen game-detail">
      <div className="detail-hero" style={{ background: `linear-gradient(160deg, ${game.accent[0]}, ${game.accent[1]})` }}>
        <span className="detail-hero-art">
          <GameArt game={game} size={260} />
        </span>
        <div className="detail-hero-text">
          <span className="detail-kicker">{game.nameEn}</span>
          <h1>{game.name}</h1>
          <p>{game.tagline}</p>
        </div>
      </div>

      <div className="stat-row">
        <div className="stat">
          <span>اللاعبين</span>
          <b>{game.players}</b>
        </div>
        <div className="stat">
          <span>المدة</span>
          <b>{game.duration}</b>
        </div>
        <div className="stat">
          <span>الصعوبة</span>
          <b>{game.difficulty}</b>
        </div>
      </div>

      {game.status === 'ready' ? (
        <>
          <div className="detail-cta">
            <button type="button" className="btn btn-gold btn-big" onClick={() => play('classic')}>
              <Icon name="play" size={18} />
              العب هلق
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => go({ name: 'party', gameId: game.id })}>
              <Icon name="friends" size={18} />
              مع الأصدقاء
            </button>
          </div>

          {game.variants && game.variants.length > 0 && (
            <section className="section">
              <h3 className="block-title">الأنماط</h3>
              <div className="variant-list">
                {game.variants.map((v) => (
                  <button key={v.id} type="button" className="variant-card" onClick={() => play(v.id)}>
                    <b>{v.name}</b>
                    <i>{v.note}</i>
                    <Icon name="play" size={16} />
                  </button>
                ))}
              </div>
            </section>
          )}
        </>
      ) : (
        <div className="soon-banner">
          <span className="soon-badge">قريباً</span>
          <b>{game.name} لسا مو جاهزة</b>
          <p>{game.pending ?? 'المحرّك لسا ما انكتب.'}</p>
          <p className="soon-note">قاعدة عندنا: ما منعرض لعبة «متاحة» إلا إذا محرّكها وواجهتها واختباراتها جاهزين.</p>
        </div>
      )}

      <section className="section">
        <h3 className="block-title">عن اللعبة</h3>
        <p className="detail-desc">{game.description}</p>
      </section>

      <section className="section">
        <h3 className="block-title">كيف تلعب</h3>
        <ol className="rules-list">
          {game.rules.map((r, i) => (
            <li key={i}>
              <span className="rule-num">{i + 1}</span>
              <div>
                <b>{r.title}</b>
                <p>{r.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
