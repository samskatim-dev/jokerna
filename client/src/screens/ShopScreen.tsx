import { useState } from 'react';
import { useApp } from '../state/app.tsx';
import { DEMO_SHOP, type DemoShopItem } from '../data/demo.ts';
import { DemoTag, Icon } from '../ui/kit.tsx';
import { toast } from '../lib/toast.ts';
import { sfx } from '../lib/sfx.ts';

const KIND_LABEL: Record<DemoShopItem['kind'], string> = {
  theme: 'طاولات',
  emote: 'ملصقات',
  title: 'ألقاب',
};

export function ShopScreen() {
  const { data, updateProfile, update } = useApp();
  const [tab, setTab] = useState<DemoShopItem['kind'] | 'all'>('all');
  const items = DEMO_SHOP.filter((i) => (tab === 'all' ? true : i.kind === tab));

  const buy = (item: DemoShopItem) => {
    if (data.owned.includes(item.id)) {
      toast('عندك إياه', 'info');
      return;
    }
    if (data.profile.coins < item.price) {
      toast('ما عندك دنانير كفاية — هالمتجر تجريبي', 'warn');
      return;
    }
    updateProfile({ coins: data.profile.coins - item.price });
    update({ owned: [...data.owned, item.id] });
    sfx.coin();
    toast(`اشتريت «${item.name}» — تجريبي`, 'good');
  };

  return (
    <div className="screen shop">
      <header className="page-head">
        <h1>المتجر</h1>
        <p>طاولات، ملصقات، وألقاب — كلها تجريبية للعرض <DemoTag text="تجريبي" /></p>
      </header>

      <div className="shop-wallet">
        <span className="wallet-pill"><Icon name="coin" size={16} />{data.profile.coins}</span>
        <span className="wallet-pill wallet-gem"><Icon name="gem" size={16} />{data.profile.gems}</span>
        <span className="shop-wallet-note">الرصيد محفوظ على هالجهاز (تجريبي)</span>
      </div>

      <div className="chip-row" role="tablist">
        {(['all', 'theme', 'emote', 'title'] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={`chip ${tab === k ? 'chip-active' : ''}`} onClick={() => setTab(k)}>
            {k === 'all' ? 'الكل' : KIND_LABEL[k]}
          </button>
        ))}
      </div>

      <div className="shop-grid">
        {items.map((item) => {
          const owned = data.owned.includes(item.id);
          return (
            <div key={item.id} className={`shop-card ${owned ? 'shop-owned' : ''}`}>
              <span className="shop-art">{item.art}</span>
              <b>{item.name}</b>
              <i>{item.desc}</i>
              <button type="button" className={owned ? 'btn btn-ghost btn-sm' : 'btn btn-gold btn-sm'} onClick={() => buy(item)}>
                {owned ? (<><Icon name="check" size={16} />عندك</>) : (<><Icon name="coin" size={16} />{item.price}</>)}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
