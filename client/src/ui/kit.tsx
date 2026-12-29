import { useEffect, useState, type ReactNode } from 'react';
import { onToast, type ToastItem } from '../lib/toast.ts';

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

const ICONS: Record<string, string> = {
  home: 'M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z',
  cards: 'M6 4h9a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm12 4 1.6 1.2 2.6 9.7A2 2 0 0 1 20.9 21L20 20.6z',
  friends: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm7 1a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-3.3 3.1-6 7-6s7 2.7 7 6zM17 14c2.8 0 5 2.2 5 5h-4c0-1.9-.7-3.6-1.9-4.8.6-.1 1.3-.2 1.9-.2z',
  events: 'M7 3v3M17 3v3M4 8h16M5 6h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zm3 8h2v2H8zm4 0h2v2h-2zm4 0h2v2h-2zm-8 4h2v2H8zm4 0h2v2h-2z',
  shop: 'M4 8h16l-1.5 12h-13zM8 8a4 4 0 0 1 8 0',
  back: 'M15 5l-7 7 7 7',
  close: 'M6 6l12 12M18 6L6 18',
  settings: 'M12 8.5A3.5 3.5 0 1 0 12 15.5 3.5 3.5 0 0 0 12 8.5zm9 3.5-2 .4a7 7 0 0 1-.7 1.7l1.2 1.7-2.2 2.2-1.7-1.2a7 7 0 0 1-1.7.7l-.4 2h-3l-.4-2a7 7 0 0 1-1.7-.7l-1.7 1.2-2.2-2.2 1.2-1.7a7 7 0 0 1-.7-1.7l-2-.4v-3l2-.4a7 7 0 0 1 .7-1.7L4.1 7.7 6.3 5.5l1.7 1.2a7 7 0 0 1 1.7-.7l.4-2h3l.4 2a7 7 0 0 1 1.7.7l1.7-1.2 2.2 2.2-1.2 1.7c.3.5.5 1.1.7 1.7l2 .4z',
  chat: 'M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4v-4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
  log: 'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5',
  sound: 'M4 9h4l5-4v14l-5-4H4zM16 8a6 6 0 0 1 0 8M18.5 5.5a9.5 9.5 0 0 1 0 13',
  mute: 'M4 9h4l5-4v14l-5-4H4zM16 9l5 6M21 9l-5 6',
  leave: 'M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5M15 8l4 4-4 4M19 12H9',
  plus: 'M12 5v14M5 12h14',
  copy: 'M9 9h10v10H9zM5 15V5h10',
  share: 'M12 3v12M8 7l4-4 4 4M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 9c0-3.9 3.6-7 8-7s8 3.1 8 7z',
  crown: 'M4 18h16l1-10-5 4-4-7-4 7-5-4z',
  coin: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 3v10M9.5 8.5c0-1 1.1-1.7 2.5-1.7s2.5.7 2.5 1.7-1 1.5-2.5 1.8-2.5.8-2.5 1.8 1.1 1.7 2.5 1.7 2.5-.7 2.5-1.7',
  gem: 'M6 4h12l3 5-9 11L3 9zM3 9h18M9 9l3 11M15 9l-3 11',
  chev: 'M9 6l6 6-6 6',
  check: 'M5 12l5 5L20 7',
  clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 4v5l3 2',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 21 21',
  send: 'M4 12 20 4l-6 16-3-6z',
  play: 'M7 5l12 7-12 7z',
  lock: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3',
  bolt: 'M13 3 5 14h6l-1 7 8-11h-6z',
  trophy: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M10 18h4M9 21h6',
  info: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 7v5M12 8v.5',
  flame: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4 0-6 1-9z',
};

export function Icon({ name, size = 22 }: { name: keyof typeof ICONS | string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name] ?? ICONS.info} />
    </svg>
  );
}

export function IconButton({ icon, label, onClick, className, badge }: { icon: string; label: string; onClick: () => void; className?: string; badge?: number }) {
  return (
    <button type="button" className={cx('icon-btn', className)} onClick={onClick} aria-label={label} title={label}>
      <Icon name={icon} />
      {badge !== undefined && badge > 0 && <span className="icon-badge">{badge}</span>}
    </button>
  );
}

export function DemoTag({ text = 'تجريبي' }: { text?: string }) {
  return <span className="demo-tag">{text}</span>;
}

export function SectionHeader({ title, sub, action, onAction, tag }: { title: string; sub?: string; action?: string; onAction?: () => void; tag?: string }) {
  return (
    <div className="section-head">
      <div className="section-head-text">
        <h3>{title}</h3>
        {sub && <span>{sub}</span>}
      </div>
      {tag && <DemoTag text={tag} />}
      {action && (
        <button type="button" className="link-btn" onClick={onAction}>
          {action}
          <Icon name="chev" size={16} />
        </button>
      )}
    </div>
  );
}

export function ProgressBar({ value, max, tone = 'gold' }: { value: number; max: number; tone?: 'gold' | 'blue' | 'green' }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <span className={`bar bar-${tone}`} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <span className="bar-fill" style={{ width: `${pct}%` }} />
    </span>
  );
}

export function Modal({
  open,
  onClose,
  kicker,
  title,
  children,
  tone,
  wide,
}: {
  open: boolean;
  onClose?: () => void;
  kicker?: string;
  title?: string;
  children: ReactNode;
  tone?: 'good' | 'bad';
  wide?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={title ?? kicker ?? 'نافذة'} onClick={onClose}>
      <div className={cx('modal-card', wide && 'modal-wide')} onClick={(e) => e.stopPropagation()}>
        <div className="modal-glow" aria-hidden="true" />
        {onClose && (
          <button type="button" className="modal-close" onClick={onClose} aria-label="إغلاق">
            <Icon name="close" size={18} />
          </button>
        )}
        {kicker && <div className="modal-kicker">{kicker}</div>}
        {title && <h2 className={cx('modal-title', tone)}>{title}</h2>}
        {children}
      </div>
    </div>
  );
}

export function Toasts() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => {
    const off = onToast((t) => {
      setItems((prev) => [...prev.slice(-2), t]);
      window.setTimeout(() => setItems((prev) => prev.filter((x) => x.id !== t.id)), 2600);
    });
    return off;
  }, []);
  return (
    <div className="toasts" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`toast toast-${t.kind}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={cx('toggle', on && 'toggle-on')} onClick={() => onChange(!on)}>
      <span />
    </button>
  );
}
