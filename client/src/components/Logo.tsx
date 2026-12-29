interface LogoProps {
  size?: number;
  withText?: boolean;
}

/** Original JOKERNA mark: a navy card tile with a golden jester crown and J stroke. */
export function LogoMark({ size = 48 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="شعار جوكرنا"
      className="logo-mark"
    >
      <defs>
        <linearGradient id="jkGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F6D77A" />
          <stop offset="1" stopColor="#C9962E" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="#0E1830" />
      <rect x="3.5" y="3.5" width="57" height="57" rx="11.5" fill="none" stroke="url(#jkGold)" strokeWidth="2.5" />
      <path d="M19 30 L17.5 17.5 L26.5 23.5 Z" fill="#D94848" />
      <path d="M32 26.5 L32 13.5 L39 23.5 Z" fill="#2FAE6A" />
      <path d="M45 30 L46.5 17.5 L37.5 23.5 Z" fill="#D4A63A" />
      <circle cx="18" cy="17" r="2.2" fill="#F6D77A" />
      <circle cx="32" cy="13" r="2.2" fill="#F6D77A" />
      <circle cx="46" cy="17" r="2.2" fill="#F6D77A" />
      <rect x="18" y="29" width="28" height="8" rx="4" fill="url(#jkGold)" />
      <path
        d="M34 37 h6 v10.5 a6 6 0 0 1 -12 0 v-1.5"
        fill="none"
        stroke="url(#jkGold)"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Logo({ size = 48, withText = true }: LogoProps) {
  return (
    <div className="logo" aria-label="JOKERNA جوكرنا">
      <LogoMark size={size} />
      {withText && (
        <div className="logo-text">
          <span className="logo-en">JOKERNA</span>
          <span className="logo-ar">جوكرنا</span>
        </div>
      )}
    </div>
  );
}
