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

  const push = useCallback((msg: TableChatMsg): number => {
    idRef.current += 1;
    const id = idRef.current;
    setMessages((prev) => [...prev.slice(-29), { ...msg, id }]);
    return id;
  }, []);

  const sendText = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const id = push({ who, text: trimmed, id: 0 });
      setNotice({ key: id, text: trimmed });
      if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
      noticeTimer.current = window.setTimeout(() => setNotice(null), 2200);
    },
    [who, push],
  );

  const sendSticker = useCallback(
    (sticker: TableSticker) => {
      const id = push({ who, text: sticker.label, sticker, id: 0 });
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

  return { messages, notice, burst, sendText, sendSticker };
}

export type TableChat = ReturnType<typeof useTableChat>;

export function TableChatPanel({
  messages,
  onText,
  onSticker,
}: {
  messages: TableChatMsg[];
  onText: (text: string) => void;
  onSticker: (sticker: TableSticker) => void;
}) {
  return (
    <>
      <ul className="chat-list">
        {messages.length === 0 && <li className="chat-empty">ابعت رسالة سريعة أو ملصق للطاولة.</li>}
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
      <div className="sticker-bar" role="group" aria-label="ملصقات تعبيرية">
        {TABLE_STICKERS.map((s) => (
          <button key={s.id} type="button" className="sticker-btn" onClick={() => onSticker(s)} title={s.label} aria-label={s.label}>
            <span>{s.emoji}</span>
          </button>
        ))}
      </div>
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
