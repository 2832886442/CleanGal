import { useEffect, useCallback, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { GameProvider, useGame, Game } from './hooks/useGameData';
import Sidebar from './components/Sidebar';
import Panel from './components/Panel';
import Toolbar from './components/Toolbar';
import GameGrid from './components/GameGrid';
import HomePage from './components/HomePage';
import WelcomePage from './components/WelcomePage';

import RankingPage from './components/RankingPage';
import SettingsPage from './components/SettingsPage';
import AboutPage from './components/AboutPage';
import DetailModal from './components/DetailModal';
import AddGameModal from './components/AddGameModal';
import ImportGameModal from './components/ImportGameModal';
import CategoryManager from './components/CategoryManager';
import FloatToolbar from './components/FloatToolbar';
import BatchBar from './components/BatchBar';
import ToastContainer, { showToast } from './components/Toast';
import GlobalLoader from './components/GlobalLoader';
import { formatError } from './utils';

interface GetGamesResult {
  games: Game[];
  custom_categories?: string[];
}

interface GetGameCoversResult {
  [key: string]: string;
}

interface DeleteGameResult {
  games: Game[];
}

interface BatchUpdateResult {
  games: Game[];
}

interface GameExitedPayload {
  game_id: string;
  play_time_added: number;
  updated: boolean;
}

interface ScreenshotCapturedPayload {
  success: boolean;
  path?: string;
  error?: string;
}

function AppInner() {
  const { state, dispatch } = useGame();
  const [showAdd, setShowAdd] = useState(false);
  const [showCats, setShowCats] = useState(false);
  const [showDetail, setShowDetail] = useState<string | null>(null);
  const [editGameId, setEditGameId] = useState<string | undefined>(undefined);
  const [showImport, setShowImport] = useState(false);

  const loadGames = useCallback(async () => {
    try {
      dispatch({ type: 'SET_LOADING', payload: '加载游戏库...' });
      const data = await invoke<GetGamesResult>('get_games');
      dispatch({ type: 'SET_GAMES', payload: data.games || [] });
      const ids = (data.games || []).filter((g: Game) => g.cover && !g.cover.startsWith('data:')).map((g: Game) => g.id);
      if (ids.length > 0) {
        try {
          const covers = await invoke<GetGameCoversResult>('get_game_covers', { gameIds: ids });
          const gamesWithCovers = (data.games || []).map((g: Game) => {
            if (covers[g.id]) return { ...g, cover: covers[g.id] };
            return g;
          });
          dispatch({ type: 'SET_GAMES', payload: gamesWithCovers });
        } catch (e) { console.warn('封面加载失败:', e); }
      }
      const cats: string[] = [];
      (data.games || []).forEach((g: Game) => { if (g.category && g.category !== '未分类' && !cats.includes(g.category)) cats.push(g.category); });
      const stored = data.custom_categories || [];

      let merged = [...new Set([...stored, ...cats])];

      const oldLocalCats = localStorage.getItem('customCategories');
      if (oldLocalCats && stored.length === 0) {
        try {
          const parsed: string[] = JSON.parse(oldLocalCats);
          const migrated = [...new Set([...parsed, ...cats])];
          merged = migrated;
          dispatch({ type: 'SET_CUSTOM_CATEGORIES', payload: migrated });
          invoke('update_custom_categories', { categories: migrated }).catch(() => { });
          localStorage.removeItem('customCategories');
        } catch (e) { console.warn('迁移旧分类数据失败:', e); }
      } else {
        dispatch({ type: 'SET_CUSTOM_CATEGORIES', payload: merged });
      }
    } catch (e) {
      showToast('error', formatError('加载游戏数据', e));
    } finally {
      dispatch({ type: 'SET_LOADING', payload: null });
    }
  }, [dispatch]);

  const loadCovers = useCallback(async () => {
    const ids = state.games.filter(g => g.cover && !g.cover.startsWith('data:')).map(g => g.id);
    if (ids.length === 0) return;
    try {
      const covers = await invoke<GetGameCoversResult>('get_game_covers', { gameIds: ids });
      const updated = state.games.map(g => { if (covers[g.id]) return { ...g, cover: covers[g.id] }; return g; });
      dispatch({ type: 'SET_GAMES', payload: updated });
    } catch (e) { console.warn('封面加载失败:', e); }
  }, [state.games, dispatch]);

  useEffect(() => { loadGames(); }, []);

  useEffect(() => {
    const handleOpenImport = () => setShowImport(true);
    window.addEventListener('open-import-modal', handleOpenImport);
    return () => window.removeEventListener('open-import-modal', handleOpenImport);
  }, []);

  useEffect(() => {
    const unlisten = listen<GameExitedPayload>('game-exited', (event) => {
      const { game_id, play_time_added, updated } = event.payload;
      dispatch({ type: 'REMOVE_RUNNING', payload: game_id });
      if (updated) {
        const game = state.games.find(g => g.id === game_id);
        showToast('info', `「${game?.name || game_id}」已退出，本次游玩 +${play_time_added} 分钟`);
        loadGames();
      }
    });
    return () => { unlisten.then(fn => fn()); };
  }, [state.games, loadGames]);

  useEffect(() => {
    const unlisten = listen<ScreenshotCapturedPayload>('screenshot-captured', (event) => {
      const { success, path, error } = event.payload;
      if (success) {
        showToast('success', `截图成功，保存到 ${path}`);
        loadGames();
      } else {
        showToast('error', `截图失败: ${error}`);
      }
    });
    return () => { unlisten.then(fn => fn()); };
  }, [loadGames]);

  const handleAddGame = () => { setEditGameId(undefined); setShowAdd(true); };
  const handleEditGame = (id: string) => { setEditGameId(id); setShowAdd(true); };
  const handleGameSaved = async () => { setShowAdd(false); setEditGameId(undefined); await loadGames(); };
  const handleImportGameSaved = async () => { setShowImport(false); await loadGames(); };

  const handleDeleteGame = async (id: string) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: '删除游戏...' });
      const data = await invoke<DeleteGameResult>('delete_game', { id });
      const updatedGames = data.games || [];
      dispatch({ type: 'SET_GAMES', payload: updatedGames });
      const ids = updatedGames.filter((g: Game) => g.cover && !g.cover.startsWith('data:')).map((g: Game) => g.id);
      if (ids.length > 0) {
        try {
          const covers = await invoke<GetGameCoversResult>('get_game_covers', { gameIds: ids });
          const gamesWithCovers = updatedGames.map((g: Game) => { if (covers[g.id]) return { ...g, cover: covers[g.id] }; return g; });
          dispatch({ type: 'SET_GAMES', payload: gamesWithCovers });
        } catch (e) { console.warn('封面加载失败:', e); }
      }
      setShowDetail(null);
      showToast('success', '游戏已删除');
    } catch (e) { showToast('error', formatError('删除游戏', e)); }
    finally { dispatch({ type: 'SET_LOADING', payload: null }); }
  };

  const handleBatchApply = async (category: string) => {
    if (!category || state.selectedIds.length === 0) { showToast('warning', '请选择目标分类'); return; }
    try {
      dispatch({ type: 'SET_LOADING', payload: '批量移动中...' });
      const data = await invoke<BatchUpdateResult>('batch_update_category', { gameIds: state.selectedIds, category });
      const updatedGames = data.games || [];
      dispatch({ type: 'SET_GAMES', payload: updatedGames });
      const ids = updatedGames.filter((g: Game) => g.cover && !g.cover.startsWith('data:')).map((g: Game) => g.id);
      if (ids.length > 0) {
        try {
          const covers = await invoke<GetGameCoversResult>('get_game_covers', { gameIds: ids });
          const gamesWithCovers = updatedGames.map((g: Game) => { if (covers[g.id]) return { ...g, cover: covers[g.id] }; return g; });
          dispatch({ type: 'SET_GAMES', payload: gamesWithCovers });
        } catch (e) { console.warn('封面加载失败:', e); }
      }
      dispatch({ type: 'EXIT_BATCH' });
      showToast('success', `已将游戏移动到「${category}」`);
    } catch (e) { showToast('error', formatError('批量操作', e)); }
    finally { dispatch({ type: 'SET_LOADING', payload: null }); }
  };

  const isGamesView = state.activeNav !== 'welcome' && state.activeNav !== 'overview'
    && state.activeNav !== 'ranking'
    && state.activeNav !== 'settings'
    && state.activeNav !== 'about';
  const isRankingView = state.activeNav === 'ranking';
  const isFullscreenView = state.activeNav === 'welcome' || state.activeNav === 'overview';

  const handleAppContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
  }, []);

  return (
    <div className="app" onContextMenu={handleAppContextMenu}>
      <Sidebar
        onAddGame={handleAddGame}
        onManageCats={() => setShowCats(true)}
      />
      {!isFullscreenView && !isRankingView && state.activeNav !== 'settings' && <Panel onManageCats={() => setShowCats(true)} />}
      <main className="main-content">
        {isGamesView && <Toolbar />}
        {isGamesView && (
          <>
            <FloatToolbar onAddGame={handleAddGame} onRefresh={loadGames} />
            {state.batchMode && <BatchBar onApply={handleBatchApply} />}
          </>
        )}
        {state.activeNav === 'welcome' ? (
          <WelcomePage />
        ) : state.activeNav === 'overview' ? (
          <HomePage onShowDetail={setShowDetail} />
        ) : state.activeNav === 'ranking' ? (
          <RankingPage />
        ) : state.activeNav === 'settings' ? (
          <SettingsPage />
        ) : state.activeNav === 'about' ? (
          <AboutPage />
        ) : (
          <GameGrid onShowDetail={setShowDetail} onAddGame={handleAddGame} onEditGame={handleEditGame} onDeleteGame={handleDeleteGame} />
        )}
      </main>

      {showDetail && <DetailModal gameId={showDetail} onClose={() => setShowDetail(null)} onEdit={handleEditGame} onDelete={handleDeleteGame} onRefresh={loadGames} />}
      {showAdd && <AddGameModal editGameId={editGameId} onClose={() => { setShowAdd(false); setEditGameId(undefined); }} onSaved={handleGameSaved} />}
      {showImport && <ImportGameModal onClose={() => setShowImport(false)} onSaved={handleImportGameSaved} />}
      {showCats && <CategoryManager onClose={() => setShowCats(false)} />}

      <ToastContainer />
      <GlobalLoader />
    </div>
  );
}

export default function App() {
  return <GameProvider><AppInner /></GameProvider>;
}