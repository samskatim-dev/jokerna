import { useMemo, useState } from 'react';
import { useApp } from '../state/app.tsx';
import { BOT_NAMES, DEMO_FRIENDS } from '../data/demo.ts';
import { GAMES, getGame } from '../data/games.ts';
import { ESTIMATION_VARIANTS, FOUR_HUNDRED_VARIANTS, LEEKHA_VARIANTS, TRIX_VARIANTS, VARIANTS } from '@shared/index.ts';
import { Avatar, GameArt } from '../ui/Art.tsx';
import { Icon } from '../ui/kit.tsx';
import { toast } from '../lib/toast.ts';
import { sfx } from '../lib/sfx.ts';
import type { Seat } from '@shared/index.ts';

type SeatKind = 'you' | 'bot' | 'open';

interface PartySeat {
  seat: Seat;
  kind: SeatKind;
  name: string;
}

function makeCode(): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += letters[Math.floor(Math.random() * letters.length)];
  return out;
}

function fallbackCopy(text: string, done: () => void): void {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    done();
  } catch {
    toast('ما قدرنا ننسخ — انسخه بيدك', 'warn');
  }
}

const SEAT_ROLE: Record<Seat, string> = { 0: 'أنت', 1: 'خصم', 2: 'شريكك', 3: 'خصم' };

export function PartyScreen({ gameId = 'tarneeb', code }: { gameId?: string; code?: string }) {
  const { data, go } = useApp();
  const game = getGame(gameId) ?? getGame('tarneeb')!;
  const isJoin = !!code;
  const [roomCode] = useState(() => code ?? makeCode());
  const [variantId, setVariantId] = useState(game.id === 'leekha' ? 'target101' : game.id === 'terks' ? 'classic' : game.id === 'estimation' ? 'teams30' : game.id === 'tarneeb400' ? 'classic' : 'classic');
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [seats, setSeats] = useState<PartySeat[]>(() => {
    const base: PartySeat[] = [
      { seat: 0, kind: 'you', name: data.profile.name },
      { seat: 1, kind: 'bot', name: BOT_NAMES[0] },
      { seat: 2, kind: 'bot', name: BOT_NAMES[1] },
      { seat: 3, kind: 'bot', name: BOT_NAMES[2] },
    ];
    return base;
  });
  const [ready, setReady] = useState(false);
  const [invited, setInvited] = useState<string[]>([]);

  const variants = useMemo(() => {
    if (game.id === 'terks') {
      return Object.values(TRIX_VARIANTS).map((v) => ({
        id: v.id,
        nameAr: v.nameAr,
        note: `${v.kingdoms} ${v.kingdoms === 1 ? 'مملكة' : 'ممالك'} · ${v.doubling ? 'تدبيل' : 'بلا تدبيل'}${v.heartsLeadRestricted ? '' : ' · كبة حرة'}`,
      }));
    }
    if (game.id === 'tarneeb400') {
      return Object.values(FOUR_HUNDRED_VARIANTS).map((v) => ({
        id: v.id,
        nameAr: v.nameAr,
        note: `هدف ${v.targetScore}${v.bid13WinsGame ? ' · طلب ١٣ يحسم' : ''}${v.risingMinBid ? '' : ' · بلا حدود صاعدة'}`,
      }));
    }
    if (game.id === 'leekha') {
      return Object.values(LEEKHA_VARIANTS).map((v) => ({
        id: v.id,
        nameAr: v.nameAr,
        note: `هدف ${v.targetScore} · تمرير ${v.passCards} أوراق${v.forcedTaleekh ? ' · تلييخ إجباري' : ''}`,
      }));
    }
    if (game.id === 'estimation') {
      return Object.values(ESTIMATION_VARIANTS).map((v) => ({
        id: v.id,
        nameAr: v.nameAr,
        note: `${v.teams ? 'فرق' : 'فردي'} · ${v.rounds !== null ? `${v.rounds} جولة` : `حتى ${v.targetScore} نقطة`}${v.carryDouble ? ' · صعايدة' : ''}`,
      }));
    }
    return Object.values(VARIANTS).map((v) => ({
      id: v.id,
      nameAr: v.nameAr,
      note: `حتى ${v.targetScore} نقطة${v.allowNoTrump ? ' · بلا حكم' : ''}${v.mustTrumpWhenVoid ? ' · حكم إجباري' : ''}`,
    }));
  }, [game.id]);
  const activeVariant = variants.find((v) => v.id === variantId) ?? variants[0];
  const link = `${window.location.origin}${window.location.pathname}#/join/${roomCode}`;

  const copy = (text: string, what: 'code' | 'link') => {
    const done = () => {
      setCopied(what);
      toast(what === 'code' ? 'انسخ الرمز — جاهز' : 'انسخ الرابط — جاهز', 'good');
      window.setTimeout(() => setCopied(null), 1600);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  };

  const cycleSeat = (seat: Seat) => {
    if (seat === 0) return;
    sfx.tap();
    setSeats((prev) =>
      prev.map((s) => {
        if (s.seat !== seat) return s;
        if (s.kind === 'bot') return { ...s, kind: 'open', name: 'بانتظار لاعب' };
        return { ...s, kind: 'bot', name: BOT_NAMES[seat] };
      }),
    );
  };

  const inviteFriend = (name: string) => {
    setInvited((prev) => (prev.includes(name) ? prev : [...prev, name]));
    // أول مقعد فاضي بياخد الصديق
    setSeats((prev) => {
      const open = prev.find((s) => s.seat !== 0 && s.kind === 'open');
      if (!open) return prev;
      return prev.map((s) => (s.seat === open.seat ? { ...s, kind: 'bot', name } : s));
    });
    toast(`دعوة ${name} جاهزة — ابعت الرابط`, 'good');
  };

  const start = () => {
    sfx.deal();
    const seatNames: Partial<Record<Seat, string>> = {};
    for (const s of seats) if (s.seat !== 0) seatNames[s.seat] = s.name;
    go({ name: 'table', gameId: game.id, variantId, code: roomCode, seatNames, mode: 'party' });
  };

  const openCount = seats.filter((s) => s.kind === 'open').length;
  const humans = seats.filter((s) => s.kind !== 'open' && s.kind !== 'bot').length + 1;

  return (
    <div className="screen party">
      <header className="page-head">
        <h1>{isJoin ? `انضمام للغرفة ${roomCode}` : 'غرفة مع الأصدقاء'}</h1>
        <p>{isJoin ? 'أنت داخل عالغرفة — جهّز حالك وخلّي المضيف يبدأ.' : 'اختر اللعبة والمقاعد والإعدادات، وابعت الرمز لأصحابك.'}</p>
      </header>

      <div className="notice notice-demo">
        <Icon name="info" size={16} />
        <span>الغرفة هلق محلية (تجريبية): المقاعد اللي بتبقى فاضية بتعبّيها بوتات. اللعب الجماعي الحقيقي عبر الإنترنت بيفتح أول ما ينشر السيرفر.</span>
      </div>

      <section className="section">
        <h3 className="block-title">١. اللعبة</h3>
        <div className="h-scroll">
          {GAMES.map((g) => {
            const disabled = g.status !== 'ready';
            const active = g.id === game.id;
            return (
              <button
                key={g.id}
                type="button"
                className={`party-game ${active ? 'party-game-active' : ''} ${disabled ? 'is-disabled' : ''}`}
                onClick={() => {
                  if (disabled) {
                    toast(`${g.name} لسا مو جاهزة — شوف صفحتها`, 'warn');
                    go({ name: 'game', id: g.id });
                    return;
                  }
                  sfx.tap();
                }}
              >
                <span className="party-game-art">
                  <GameArt game={g} size={92} />
                  {disabled && <span className="soon-badge">قريباً</span>}
                </span>
                <b>{g.name}</b>
              </button>
            );
          })}
        </div>
      </section>

      <section className="section">
        <h3 className="block-title">٢. المقاعد والفرق</h3>
        <div className="seat-editor">
          {seats.map((s) => (
            <div key={s.seat} className={`seat-edit seat-edit-${s.kind}`}>
              <Avatar name={s.kind === 'open' ? '؟' : s.name} size={42} online={s.kind !== 'open'} />
              <div className="seat-edit-text">
                <b>{s.kind === 'you' ? `${s.name} (أنت)` : s.name}</b>
                <i>{SEAT_ROLE[s.seat]} · {s.kind === 'bot' ? 'بوت' : s.kind === 'open' ? 'فاضي' : 'لاعب'}</i>
              </div>
              {s.seat !== 0 && (
                <button type="button" className="mini-btn" onClick={() => cycleSeat(s.seat)}>
                  {s.kind === 'bot' ? 'خلّيه فاضي' : 'حطّ بوت'}
                </button>
              )}
            </div>
          ))}
        </div>
        <p className="seat-note">
          {game.teams ? 'الفرق: فريقك = مقعد ١ + مقعد ٣ (قبالك) · الخصم = مقعد ٢ + مقعد ٤.' : 'هاللعبة فردية — كل لاعب إلو نقاطه.'} المقاعد الفاضية: {openCount}.
        </p>
      </section>

      <section className="section">
        <h3 className="block-title">٣. الإعدادات</h3>
        <div className="variant-list">
          {variants.map((v) => (
            <button key={v.id} type="button" className={`variant-card ${variantId === v.id ? 'variant-active' : ''}`} onClick={() => { sfx.tap(); setVariantId(v.id); }}>
              <b>{v.nameAr}</b>
              <i>{v.note}</i>
              {variantId === v.id && <Icon name="check" size={18} />}
            </button>
          ))}
        </div>
      </section>

      <section className="section">
        <h3 className="block-title">٤. الدعوة</h3>
        <div className="invite-card">
          <span className="invite-label">رمز الغرفة</span>
          <div className="invite-code" dir="ltr">{roomCode}</div>
          <div className="invite-actions">
            <button type="button" className="btn btn-gold" onClick={() => copy(roomCode, 'code')}>
              <Icon name={copied === 'code' ? 'check' : 'copy'} size={18} />
              نسخ الرمز
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => copy(link, 'link')}>
              <Icon name={copied === 'link' ? 'check' : 'copy'} size={18} />
              نسخ الرابط
            </button>
            <a className="btn btn-wa" href={`https://wa.me/?text=${encodeURIComponent(`تعا نلعب ${game.name} على جوكرنا! رمز الغرفة: ${roomCode}\n${link}`)}`} target="_blank" rel="noreferrer">
              <Icon name="share" size={18} />
              واتساب
            </a>
          </div>
          <p className="invite-link" dir="ltr">{link}</p>
        </div>

        <div className="invite-friends">
          {DEMO_FRIENDS.filter((f) => f.online).map((f) => (
            <button key={f.id} type="button" className={`invite-friend ${invited.includes(f.name) ? 'invited' : ''}`} onClick={() => inviteFriend(f.name)}>
              <Avatar name={f.name} size={38} online />
              <span>{f.name}</span>
              <em>{invited.includes(f.name) ? 'مدعو' : 'ادعُ'}</em>
            </button>
          ))}
        </div>
      </section>

      <div className="party-footer">
        <div className="party-status">
          <b>{activeVariant.nameAr}</b>
          <i>{humans} لاعب · {seats.length - humans} بوت · جاهزين للبدء</i>
        </div>
        <div className="party-footer-actions">
          <button type="button" className={`btn btn-ghost ${ready ? 'is-ready' : ''}`} onClick={() => { setReady((r) => !r); sfx.tap(); }}>
            <Icon name={ready ? 'check' : 'clock'} size={18} />
            {ready ? 'جاهز' : 'تجهيز'}
          </button>
          <button type="button" className="btn btn-gold btn-big" onClick={start} disabled={!ready && !isJoin}>
            <Icon name="play" size={18} />
            {isJoin ? 'ادخل اللعب' : 'ابدأ اللعبة'}
          </button>
        </div>
        {!ready && !isJoin && <p className="party-hint">اضغط «تجهيز» بعدين «ابدأ اللعبة».</p>}
      </div>
    </div>
  );
}
