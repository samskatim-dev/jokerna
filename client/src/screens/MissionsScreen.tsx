import { useState } from 'react';
import { useApp } from '../state/app.tsx';
import { DEMO_MISSIONS } from '../data/demo.ts';
import { DemoTag, Icon, ProgressBar } from '../ui/kit.tsx';
import { toast } from '../lib/toast.ts';
import { sfx } from '../lib/sfx.ts';

export function MissionsScreen() {
  const { data, update, updateProfile } = useApp();
  const [, setTick] = useState(0);

  const claim = (id: string, reward: number) => {
    if (data.claimedMissions.includes(id)) return;
    update({ claimedMissions: [...data.claimedMissions, id] });
    updateProfile({ coins: data.profile.coins + reward });
    sfx.coin();
    setTick((t) => t + 1);
    toast(`خدت ${reward} دينار (تجريبي)`, 'good');
  };

  return (
    <div className="screen missions">
      <header className="page-head">
        <h1>المهام</h1>
        <p>مهام يومية بتعطيك دنانير XP <DemoTag text="تجريبي" /></p>
      </header>

      <div className="notice notice-demo">
        <Icon name="info" size={16} />
        <span>تقدم المهام هون ثابت للعرض — التتبع الحقيقي بيشتغل لما تنربط المباريات بالحساب.</span>
      </div>

      <div className="mission-list">
        {DEMO_MISSIONS.map((m) => {
          const done = m.progress >= m.target || data.claimedMissions.includes(m.id);
          const claimed = data.claimedMissions.includes(m.id);
          return (
            <div key={m.id} className={`mission-card ${done ? 'mission-done' : ''}`}>
              <div className="mission-top">
                <b>{m.title}</b>
                <span className="mission-reward"><Icon name="coin" size={14} />{m.reward}</span>
              </div>
              <ProgressBar value={done ? m.target : m.progress} max={m.target} tone={done ? 'gold' : 'blue'} />
              <div className="mission-bottom">
                <em>{done ? m.target : m.progress}/{m.target}</em>
                <button type="button" className={claimed ? 'btn btn-ghost btn-sm' : 'btn btn-gold btn-sm'} disabled={!done || claimed} onClick={() => claim(m.id, m.reward)}>
                  {claimed ? 'انستلمت' : done ? 'استلم' : 'لسا'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
