import { useCallback, useEffect, useRef, useState } from 'react';
import { QUICK_CHAT } from '../data/demo.ts';
import { TABLE_STICKERS, type TableSticker } from '../data/stickers.ts';
import { sfx } from '../lib/sfx.ts';

export interface TableChatMsg {
  id: number;
  who: string;
  text: string;
  sticker?: TableSticker;
}

export interface ChatBurst {
  key: number;
  who: string;
  sticker: TableSticker;
}

/** ملصقات الطاولة — قناة وحدة بين زر الملصقات داخل اللعبة وهوك الدردشة تبع الطاولة المفتوحة. */
type StickerHandler = (sticker: TableSticker) => void;
const stickerHandlers = new Set<StickerHandler>();

/** يبعت ملصق للطاولة المفتوحة (useTableChat بتستقبله وتضيفه للشات + بيرست + صوت). */
export function emitTableSticker(sticker: TableSticker) {
  if (stickerHandlers.size === 0) {
    sfx.sticker(sticker.sound);
    return;
  }
  stickerHandlers.forEach((h) => h(sticker));
}

/** دردشة الطاولة: رسائل نصية + ملصقات تعبيرية بصوت + إشعار عائم. */
export function useTableChat(who: string) {
  const [messages, setMessages] = useState<TableChatMsg[]>([]);
  const [notice, setNotice] = useState<{ key: number; text: string } | null>(null);
  const [burst, setBurst] = useState<ChatBurst | null>(null);
  const idRef = useRef(0);
  const noticeTimer = useRef<number | null>(null);
  const burstTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
      if (burstTimer.current) window.clearTimeout(burstTimer.current);
    },
    [],
  );

  const push = useCallback((msg: Omit<TableChatMsg, 'id'>) => {
    idRef.current += 1;
    const id = idRef.current;
    setMessages((prev) => [...prev.slice(-29), { id, ...msg }]);
    return id;
  }, []);

  const sendText = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const id = push({ who, text: trimmed });
      setNotice({ key: id, text: trimmed });
      if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
      noticeTimer.current = window.setTimeout(() => setNotice(null), 2200);
    },
    [who, push],
  );

  const sendSticker = useCallback(
    (sticker: TableSticker) => {
      const id = push({ who, text: sticker.label, sticker });
      setBurst({ key: id, who, sticker });
      setNotice({ key: id, text: `${sticker.emoji} ${sticker.label}` });
      sfx.sticker(sticker.sound);
      if (burstTimer.current) window.clearTimeout(burstTimer.current);
      burstTimer.current = window.setTimeout(() => setBurst(null), 1900);
      if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
      noticeTimer.current = window.setTimeout(() => setNotice(null), 2200);
    },
    [who, push],
  );

  // زر الملصقات داخل اللعبة يبعت عالطاولة المفتوحة
  useEffect(() => {
    const handler: StickerHandler = (sticker) => sendSticker(sticker);
    stickerHandlers.add(handler);
    return () => {
      stickerHandlers.delete(handler);
    };
  }, [sendSticker]);

  return { messages, notice, burst, sendText, sendSticker };
}

export type TableChat = ReturnType<typeof useTableChat>;

export function TableChatPanel({
  messages,
  onText,
}: {
  messages: TableChatMsg[];
  onText: (text: string) => void;
  onSticker?: (sticker: TableSticker) => void;
}) {
  return (
    <>
      <ul className="chat-list">
        {messages.length === 0 && <li className="chat-empty">ابعت رسالة سريعة للطاولة.</li>}
        {messages.map((m) => (
          <li key={m.id} className={m.sticker ? 'chat-sticker-row' : undefined}>
            <b>{m.who}</b>
            {m.sticker ? (
              <span className="chat-sticker">
                <em>{m.sticker.emoji}</em>
                <i>{m.sticker.label}</i>
              </span>
            ) : (
              <span>{m.text}</span>
            )}
          </li>
        ))}
      </ul>
      <div className="quick-chat">
        {QUICK_CHAT.map((q) => (
          <button key={q.id} type="button" className="quick-chat-btn" onClick={() => onText(q.text)}>
            <span>{q.glyph}</span>
            {q.text}
          </button>
        ))}
      </div>
    </>
  );
}

/** زر الملصقات الصوتية داخل شاشة اللعب — بيفتح شبكة الملصقات فوق الطاولة. */
export function StickerDock() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className={`sticker-dock ${open ? 'sticker-dock-open' : ''}`}>
      {open && (
        <div className="sticker-dock-tray" role="group" aria-label="ملصقات صوتية">
          {TABLE_STICKERS.map((s) => (
            <button
              key={s.id}
              type="button"
              className="sticker-btn"
              onClick={() => {
                emitTableSticker(s);
                setOpen(false);
              }}
              title={s.label}
              aria-label={s.label}
            >
              <span>{s.emoji}</span>
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        className="sticker-dock-btn"
        aria-label="ملصقات صوتية"
        aria-expanded={open}
        onClick={() => {
          sfx.tap();
          setOpen((v) => !v);
        }}
      >
        <span aria-hidden="true">{open ? '✕' : '😀'}</span>
      </button>
    </div>
  );
}

/** ملصق كبير بيطلع فوق الطاولة لحظة الإرسال. */
export function StickerBurst({ burst }: { burst: ChatBurst | null }) {
  if (!burst) return null;
  return (
    <div className="sticker-burst" key={burst.key} role="status">
      <span className="sticker-burst-emoji">{burst.sticker.emoji}</span>
      <b>
        {burst.who}: {burst.sticker.label}
      </b>
    </div>
  );
}
