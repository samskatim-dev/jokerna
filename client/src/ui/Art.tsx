import type { CSSProperties } from 'react';
import type { GameInfo } from '../data/games.ts';

export function Logo({ size = 48, withText = false }: { size?: number; withText?: boolean }) {
  return (
    <span className="brand" style={{ gap: size * 0.18 }}>
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="brand-mark">
        <defs>
          <linearGradient id="lg-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#F7E3A8" />
            <stop offset="0.45" stopColor="#D4A447" />
            <stop offset="1" stopColor="#8A6520" />
          </linearGradient>
          <linearGradient id="lg-navy" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#173F8F" />
            <stop offset="1" stopColor="#070D1A" />
          </linearGradient>
        </defs>
        <circle cx="32" cy="32" r="30" fill="url(#lg-navy)" stroke="url(#lg-gold)" strokeWidth="2.5" />
        <path d="M32 12 L50 32 L32 52 L14 32 Z" fill="none" stroke="url(#lg-gold)" strokeWidth="1.2" opacity="0.55" />
        <text
          x="32"
          y="43"
          textAnchor="middle"
          fontFamily="Georgia, 'Times New Roman', serif"
          fontWeight="700"
          fontSize="30"
          fill="url(#lg-gold)"
        >
          J
        </text>
        <circle cx="32" cy="17" r="2.4" fill="url(#lg-gold)" />
      </svg>
      {withText && (
        <span className="brand-text" style={{ fontSize: size * 0.42 }}>
          <b>جوكرنا</b>
          <i>JOKERNA</i>
        </span>
      )}
    </span>
  );
}

const ART_GLYPH: Record<string, { main: string; back: string; corner: string }> = {
  tarneeb: { main: '♠', back: '♥', corner: '♦' },
  terks: { main: '♛', back: '♥', corner: '♣' },
  tarneeb400: { main: '♦', back: '♠', corner: '♥' },
  leekha: { main: '♥', back: '♣', corner: '♦' },
  estimation: { main: '✦', back: '♠', corner: '♣' },
  kout: { main: '★', back: '♥', corner: '♦' },
  baloot: { main: '♣', back: '♦', corner: '♠' },
  hand: { main: '♣', back: '♥', corner: '♠' },
  omani61: { main: '٦١', back: '♠', corner: '♥' },
  tonj: { main: '♚', back: '♦', corner: '♣' },
  shayeb: { main: '♚', back: '♥', corner: '♠' },
  basra: { main: '①', back: '♦', corner: '♣' },
  konkan: { main: '♠', back: '♣', corner: '♦' },
  ronda: { main: '⚔', back: '♦', corner: '♣' },
  rami: { main: '♣', back: '♠', corner: '♥' },
  balootMaghreb: { main: '♠', back: '♥', corner: '♦' },
  tarneebGulf: { main: '♠', back: '♦', corner: '♥' },
  jackaroo: { main: '♞', back: '♣', corner: '♥' },
  tawla: { main: '⚄', back: '⚂', corner: '⚀' },
  zahr: { main: '⚅', back: '⚂', corner: '⚀' },
  domino: { main: '⚁', back: '⚀', corner: '⚂' },
  dama: { main: '⏺', back: '⏺', corner: '⏺' },
  chess: { main: '♞', back: '♜', corner: '♝' },
  mahibes: { main: '◎', back: '●', corner: '○' },
  ludo: { main: '⚄', back: '⚂', corner: '⚀' },
  billiards: { main: '●', back: '●', corner: '●' },
};

/** غلاف اللعبة: بطاقات متراكبة + رمز اللعبة، بخلفية متدرجة خاصة بكل لعبة. */
export function GameArt({ game, size = 120, round = false }: { game: GameInfo; size?: number; round?: boolean }) {
  const g = ART_GLYPH[game.art] ?? { main: '♠', back: '♥', corner: '♣' };
  const gid = `ga-${game.id}`;
  const w = size;
  const h = round ? size : Math.round(size * 0.78);
  return (
    <svg width={w} height={h} viewBox="0 0 160 124" aria-hidden="true" className="game-art" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={`${gid}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={game.accent[0]} />
          <stop offset="1" stopColor={game.accent[1]} />
        </linearGradient>
        <radialGradient id={`${gid}-glow`} cx="0.72" cy="0.18" r="0.8">
          <stop offset="0" stopColor="#F7E3A8" stopOpacity="0.35" />
          <stop offset="1" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${gid}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F7E3A8" />
          <stop offset="0.5" stopColor="#D4A447" />
          <stop offset="1" stopColor="#8A6520" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="160" height="124" fill={`url(#${gid}-bg)`} />
      <rect x="0" y="0" width="160" height="124" fill={`url(#${gid}-glow)`} />
      <g opacity="0.9">
        <rect x="18" y="34" width="52" height="74" rx="8" transform="rotate(-14 44 71)" fill="#FBF7EF" opacity="0.22" />
        <rect x="36" y="26" width="52" height="74" rx="8" transform="rotate(-4 62 63)" fill="#FBF7EF" opacity="0.34" />
        <rect x="54" y="22" width="52" height="74" rx="8" transform="rotate(7 80 59)" fill="#FBF7EF" opacity="0.92" />
        <text x="80" y="70" textAnchor="middle" fontSize="34" transform="rotate(7 80 59)" fill={game.accent[1]}>
          {g.main}
        </text>
      </g>
      <text x="138" y="30" textAnchor="middle" fontSize="22" fill={`url(#${gid}-gold)`} opacity="0.85">
        {g.corner}
      </text>
      <text x="20" y="112" textAnchor="middle" fontSize="18" fill="#FBF7EF" opacity="0.5">
        {g.back}
      </text>
    </svg>
  );
}

const AVATAR_PALETTES: [string, string][] = [
  ['#173F8F', '#0A1428'],
  ['#7A1F2B', '#2A0A12'],
  ['#0F5A4A', '#04221B'],
  ['#4B2A7A', '#150B2B'],
  ['#8A6520', '#2A1A04'],
  ['#1F5A7A', '#06202C'],
  ['#6B1F5A', '#240720'],
];

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

export function Avatar({
  name,
  size = 44,
  online,
  ring = false,
  style,
}: {
  name: string;
  size?: number;
  online?: boolean;
  ring?: boolean;
  style?: CSSProperties;
}) {
  const pal = AVATAR_PALETTES[hashStr(name) % AVATAR_PALETTES.length];
  const ch = name.trim().charAt(0) || '؟';
  return (
    <span
      className={`avatar${ring ? ' avatar-ring' : ''}`}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.44,
        background: `linear-gradient(140deg, ${pal[0]}, ${pal[1]})`,
        ...style,
      }}
      aria-label={name}
    >
      <span>{ch}</span>
      {online !== undefined && <i className={`presence ${online ? 'on' : 'off'}`} />}
    </span>
  );
}
