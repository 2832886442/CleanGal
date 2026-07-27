import { useEffect, useRef, useState, useCallback } from 'react';
import { createApp } from 'vue';
import { useGame, Game } from '../hooks/useGameData';
import { showToast } from './Toast';
import { onBridgeChange, syncGamesFromReact } from '@/rating-vue/bridge';
import RatingApp from '@/rating-vue/RatingApp.vue';

declare global {
  interface Window {
    __kurisuToast?: typeof showToast;
    __kurisuGalGames?: Game[];
  }
}

export default function RatingPage() {
  const { state } = useGame();
  const containerRef = useRef<HTMLDivElement>(null);
  const vueApp = useRef<ReturnType<typeof createApp> | null>(null);
  const [, tick] = useState(0);

  useEffect(() => {
    window.__kurisuToast = showToast;
    window.__kurisuGalGames = state.games;
    syncGamesFromReact(state.games);
    return () => {
      window.__kurisuToast = undefined;
      window.__kurisuGalGames = undefined;
    };
  }, []);

  useEffect(() => {
    window.__kurisuGalGames = state.games;
    syncGamesFromReact(state.games);
  }, [state.games]);

  const handleBridgeChange = useCallback(() => {
    tick(n => n + 1);
  }, []);

  useEffect(() => {
    onBridgeChange(handleBridgeChange);
  }, [handleBridgeChange]);

  useEffect(() => {
    if (!containerRef.current) return;
    const app = createApp(RatingApp);
    app.mount(containerRef.current);
    vueApp.current = app;
    return () => {
      app.unmount();
      vueApp.current = null;
    };
  }, []);

  return <div ref={containerRef} className="rating-vue-root" />;
}
