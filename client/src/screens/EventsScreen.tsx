import { useApp } from '../state/app.tsx';
import { DEMO_EVENTS } from '../data/demo.ts';
import { DemoTag, Icon, SectionHeader } from '../ui/kit.tsx';
import { toast } from '../lib/toast.ts';

export function EventsScreen() {
  const { go } = useApp();
  return (
    <div className="screen events">
      <header className="page-head">
        <h1>الأحداث والبطولات</h1>
        <p>بطولات أسبوعية وتحديات للفوز بجوائز <DemoTag text="تجريبي" /></p>
      </header>

      <div className="notice notice-demo">
        <Icon name="info" size={16} />
        <span>التسجيل بالبطولات بيفتح أول ما تنربط الحسابات — هلق فيك تشوف الشكل والتفاصيل.</span>
      </div>

      <div className="event-list">
        {DEMO_EVENTS.map((ev) => (
          <div key={ev.id} className="event-row" style={{ background: `linear-gradient(135deg, ${ev.accent[0]}, ${ev.accent[1]})` }}>
            <div className="event-row-top">
              <span className="event-status">{ev.status === 'open' ? 'التسجيل مفتوح' : ev.status === 'live' ? 'مباشر' : 'قريباً'}</span>
              <span className="event-players">
                <Icon name="user" size={14} />
                {ev.players} لاعب
              </span>
            </div>
            <b>{ev.title}</b>
            <i>{ev.game} · {ev.startsAt}</i>
            <div className="event-row-bottom">
              <span className="event-prize">
                <Icon name="trophy" size={16} />
                {ev.prize}
              </span>
              <button type="button" className="btn btn-gold btn-sm" onClick={() => toast('التسجيل بيفتح مع الحسابات', 'info')}>
                التفاصيل
              </button>
            </div>
          </div>
        ))}
      </div>

      <section className="section">
        <SectionHeader title="تحديات أسبوعية" tag="تجريبي" />
        <div className="mission-list">
          <div className="mission-row">
            <div className="mission-top">
              <b>اكسب ٣ جولات طرنيب هالأسبوع</b>
              <span className="mission-reward"><Icon name="coin" size={14} />100</span>
            </div>
            <span className="mission-note">الجوائز تجريبية للعرض.</span>
          </div>
          <div className="mission-row">
            <div className="mission-top">
              <b>العب مع ٣ أصدقاء مختلفين</b>
              <span className="mission-reward"><Icon name="gem" size={14} />5</span>
            </div>
            <span className="mission-note">بدها غرف حقيقية (السيرفر).</span>
          </div>
        </div>
      </section>

      <button type="button" className="btn btn-ghost btn-block" onClick={() => go({ name: 'leaderboard' })}>
        <Icon name="trophy" size={18} />
        صدارة اللاعبين
      </button>
    </div>
  );
}
