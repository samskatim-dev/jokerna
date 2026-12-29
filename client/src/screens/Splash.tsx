import { Logo } from '../ui/Art.tsx';

export function Splash() {
  return (
    <div className="splash" role="status" aria-label="جوكرنا">
      <div className="splash-glow" aria-hidden="true" />
      <div className="splash-cards" aria-hidden="true">
        <span className="splash-card sc1">♠</span>
        <span className="splash-card sc2">♥</span>
        <span className="splash-card sc3">♦</span>
      </div>
      <div className="splash-logo">
        <Logo size={92} withText />
      </div>
      <p className="splash-tag">ألعاب الورق العربية… على أصولها</p>
      <div className="splash-loader" aria-hidden="true">
        <span />
      </div>
    </div>
  );
}
