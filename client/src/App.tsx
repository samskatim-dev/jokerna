import { useState } from 'react';
import { GameTable } from './components/GameTable.tsx';
import { HomeScreen } from './components/HomeScreen.tsx';
import { useTarneebGame } from './game/useTarneebGame.ts';

export default function App() {
  const game = useTarneebGame();
  const [screen, setScreen] = useState<'home' | 'table'>('home');

  const handleStart = () => {
    game.start();
    setScreen('table');
  };

  const handleQuit = () => {
    game.quit();
    setScreen('home');
  };

  return (
    <div className="app-shell">
      {screen === 'home' || !game.state ? (
        <HomeScreen
          variantId={game.variantId}
          onSelectVariant={(id) => game.setVariantId(id)}
          onStart={handleStart}
        />
      ) : (
        <GameTable game={{ ...game, quit: handleQuit }} />
      )}
    </div>
  );
}
