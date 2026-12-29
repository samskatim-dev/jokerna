import { useMemo, useState } from 'react';
import { useApp } from '../state/app.tsx';
import {
  CATEGORIES,
  CATEGORY_LABELS,
  COUNTRIES,
  COUNTRY_BY_ID,
  GAMES,
  REGION_LABELS,
  countryNames,
  getGame,
  type CountryId,
  type GameCategory,
  type GameInfo,
  type RegionId,
} from '../data/games.ts';
import { GameArt } from '../ui/Art.tsx';
import { Icon } from '../ui/kit.tsx';
import { sfx } from '../lib/sfx.ts';

const REGION_IDS: (RegionId | 'all')[] = ['all', 'levant', 'gulf', 'egypt', 'iraq', 'maghreb', 'other'];

export function LibraryScreen() {
  const { route, go } = useApp();
  const initialCat = route.name === 'library' && route.cat ? (route.cat as GameCategory | 'all') : 'all';
  const [cat, setCat] = useState<GameCategory | 'all'>(initialCat);
  const [region, setRegion] = useState<RegionId | 'all'>('all');
  const [country, setCountry] = useState<CountryId | 'all'>('all');
  const [query, setQuery] = useState('');

  const regionCountries = useMemo(
    () => (region === 'all' ? COUNTRIES : COUNTRIES.filter((c) => c.region === region)),
    [region],
  );

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GAMES.filter((g) => (cat === 'all' ? true : g.category === cat))
      .filter((g) => (region === 'all' ? true : g.countries.some((c) => COUNTRY_BY_ID[c].region === region)))
      .filter((g) => (country === 'all' ? true : g.countries.includes(country)))
      .filter((g) =>
        q
          ? g.name.toLowerCase().includes(q) || g.nameEn.toLowerCase().includes(q) || g.tagline.toLowerCase().includes(q)
          : true,
      )
      .sort((a, b) => (a.status === b.status ? b.popularity - a.popularity : a.status === 'ready' ? -1 : 1));
  }, [cat, region, country, query]);

  const readyCount = GAMES.filter((g) => g.status === 'ready').length;

  return (
    <div className="screen library">
      <header className="page-head">
        <h1>مكتبة الألعاب العربية</h1>
        <p>{GAMES.length} لعبة ورق وطاولة من الشام والخليج ومصر والعراق والمغرب — {readyCount} جاهزة للعب هلق والباقي موثّق وبانتظار المحرّك.</p>
      </header>

      <div className="search-box">
        <Icon name="search" size={18} />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="دور على لعبة… (طرنيب، تركس، دومينو)" aria-label="بحث" />
      </div>

      <div className="chip-row" role="tablist" aria-label="تصنيفات">
        {CATEGORIES.map((c) => (
          <button key={c} type="button" role="tab" aria-selected={cat === c} className={`chip ${cat === c ? 'chip-active' : ''}`} onClick={() => { sfx.tap(); setCat(c); }}>
            {CATEGORY_LABELS[c]}
          </button>
        ))}
      </div>

      <div className="chip-row" role="tablist" aria-label="المنطقة">
        {REGION_IDS.map((r) => (
          <button
            key={r}
            type="button"
            role="tab"
            aria-selected={region === r}
            className={`chip ${region === r ? 'chip-active' : ''}`}
            onClick={() => { sfx.tap(); setRegion(r); setCountry('all'); }}
          >
            {REGION_LABELS[r]}
          </button>
        ))}
      </div>

      {region !== 'all' && (
        <div className="chip-row chip-row-country" role="tablist" aria-label="البلد">
          <button type="button" className={`chip chip-country ${country === 'all' ? 'chip-active' : ''}`} onClick={() => { sfx.tap(); setCountry('all'); }}>
            كل {REGION_LABELS[region]}
          </button>
          {regionCountries.map((c) => (
            <button key={c.id} type="button" className={`chip chip-country ${country === c.id ? 'chip-active' : ''}`} onClick={() => { sfx.tap(); setCountry(c.id); }}>
              <span>{c.flag}</span> {c.name}
            </button>
          ))}
        </div>
      )}

      <p className="library-note">أي لعبة متاحة لأي لاعب مهما كان بلده — الفلتر للاستكشاف بس.</p>

      {list.length === 0 ? (
        <div className="empty-state">
          <Icon name="search" size={30} />
          <b>ما لقينا لعبة بهالفلتر</b>
          <span>جرّب كلمة تانية أو ارجع لكل البلاد.</span>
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
                <em className="game-tile-country">{countryNames(g, 2)}</em>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function CountriesRow({ game }: { game: GameInfo }) {
  const [open, setOpen] = useState(false);
  const list = open ? game.countries : game.countries.slice(0, 6);
  return (
    <div className="country-row">
      {list.map((id) => (
        <span key={id} className="country-chip">
          <span>{COUNTRY_BY_ID[id].flag}</span> {COUNTRY_BY_ID[id].name}
        </span>
      ))}
      {game.countries.length > 6 && !open && (
        <button type="button" className="country-chip country-more" onClick={() => setOpen(true)}>
          +{game.countries.length - 6}
        </button>
      )}
    </div>
  );
}

export function GameDetailScreen({ id }: { id: string }) {
  const { go, update, data } = useApp();
  const [variant, setVariant] = useState<string>(() => 'classic');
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

  const activeVariant = game.variants?.find((v) => v.id === variant) ?? game.variants?.[0];

  const play = (variantId?: string) => {
    sfx.tap();
    update({ recent: [game.id, ...data.recent].filter((v, i, a) => a.indexOf(v) === i).slice(0, 6) });
    if (game.status === 'ready') {
      go({ name: 'table', gameId: game.id, variantId: variantId ?? game.variants?.[0]?.id ?? 'classic', mode: 'solo' });
    }
  };

  const shareText = `تعا نلعب ${game.name} على جوكرنا! ${typeof window !== 'undefined' ? window.location.href : ''}`;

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
        <div className="stat">
          <span>النوع</span>
          <b>{CATEGORY_LABELS[game.category]}</b>
        </div>
      </div>

      <section className="section">
        <h3 className="block-title">وين بتنلعب؟</h3>
        <CountriesRow game={game} />
      </section>

      {game.status === 'ready' ? (
        <>
          <div className="detail-cta detail-cta-3">
            <button type="button" className="btn btn-gold btn-big" onClick={() => play(activeVariant?.id)}>
              <Icon name="play" size={18} />
              لعب سريع
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => { sfx.tap(); go({ name: 'party', gameId: game.id }); }}>
              <Icon name="friends" size={18} />
              إنشاء غرفة
            </button>
            <a className="btn btn-wa" href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noreferrer">
              <Icon name="share" size={18} />
              دعوة أصدقاء
            </a>
          </div>

          {game.variants && game.variants.length > 0 && (
            <section className="section">
              <h3 className="block-title">الأنماط المحلية</h3>
              <div className="variant-list">
                {game.variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    className={`variant-card ${variant === v.id ? 'variant-active' : ''}`}
                    onClick={() => { sfx.tap(); setVariant(v.id); }}
                  >
                    <b>{v.name}</b>
                    <i>{v.note}</i>
                    {variant === v.id ? <Icon name="check" size={18} /> : <Icon name="play" size={16} />}
                  </button>
                ))}
              </div>
              <p className="modal-note">اختر النمط قبل ما تضغط «لعب سريع».</p>
            </section>
          )}
        </>
      ) : (
        <div className="soon-banner">
          <span className="soon-badge">قيد التطوير</span>
          <b>{game.name} لسا مو جاهزة للعب</b>
          <p>{game.pending ?? 'المحرّك لسا ما انكتب.'}</p>
          <p className="soon-note">قاعدة عندنا: ما منعرض لعبة «جاهزة» إلا إذا محرّكها واختباراتها وشاشتها مكتملين — القواعد هون موثّقة من مصادر عامة.</p>

          <div className="detail-cta detail-cta-2" style={{ marginTop: 12 }}>
            <a className="btn btn-wa" href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noreferrer">
              <Icon name="share" size={18} />
              دعوة أصدقاء
            </a>
          </div>

          {game.variants && game.variants.length > 0 && (
            <section className="section">
              <h3 className="block-title">الأنماط المحلية (مخططة)</h3>
              <div className="variant-list">
                {game.variants.map((v) => (
                  <div key={v.id} className="variant-card variant-card-static">
                    <b>{v.name}</b>
                    <i>{v.note}</i>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <section className="section">
        <h3 className="block-title">عن اللعبة</h3>
        <p className="detail-desc">{game.description}</p>
      </section>

      <section className="section">
        <h3 className="block-title">كيف تلعب — الشرح قبل اللعب</h3>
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

      {game.sources && game.sources.length > 0 && (
        <section className="section">
          <h3 className="block-title">المصادر</h3>
          <ul className="source-list">
            {game.sources.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
