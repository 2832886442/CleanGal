import { useMemo, useState, useCallback } from 'react';
import { useGame, Game } from '../hooks/useGameData';
import GameCard from './GameCard';
import Pagination from './Pagination';
import Icon from './Icon';
import ContextMenu from './ContextMenu';

interface GameGridProps {
  onShowDetail: (gameId: string) => void;
  onAddGame: () => void;
  onEditGame: (id: string) => void;
  onDeleteGame: (id: string) => void;
}

export default function GameGrid({ onShowDetail, onAddGame, onEditGame, onDeleteGame }: GameGridProps) {
  const { state, getFilteredGames } = useGame();
  const filtered = useMemo(() => getFilteredGames(), [getFilteredGames]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / state.pageSize));
  const currentPage = Math.min(state.currentPage, totalPages);
  const startIdx = (currentPage - 1) * state.pageSize;
  const pagedGames = filtered.slice(startIdx, startIdx + state.pageSize);

  const [menu, setMenu] = useState<{ x: number; y: number; items: any[] } | null>(null);

  const handleGridContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    if (state.batchMode) return;
    setMenu({
      x: e.clientX,
      y: e.clientY,
      items: [{
        label: '添加游戏',
        icon: 'plus',
        onClick: () => { onAddGame(); setMenu(null); }
      }]
    });
  }, [state.batchMode, onAddGame]);

  const handleGameContextMenu = useCallback((e: React.MouseEvent, game: Game) => {
    e.preventDefault();
    e.stopPropagation();
    if (state.batchMode) return;
    setMenu({
      x: e.clientX,
      y: e.clientY,
      items: [
        {
          label: '修改游戏',
          icon: 'edit',
          onClick: () => { onEditGame(game.id); setMenu(null); }
        },
        {
          label: '删除游戏',
          icon: 'trash-2',
          danger: true,
          onClick: () => {
            setMenu(null);
            if (confirm(`确定要删除「${game.name}」吗？`)) {
              onDeleteGame(game.id);
            }
          }
        }
      ]
    });
  }, [state.batchMode, onEditGame, onDeleteGame]);

  if (filtered.length === 0) {
    return (
      <>
        <div className="empty-state" onContextMenu={handleGridContextMenu}>
          <div className="empty-icon"><Icon name="library" size={48} strokeWidth={1.2} /></div>
          <h3>还没有游戏</h3>
          <p>点击侧边栏的「+」按钮或上方胶囊栏的添加图标开始管理你的 Galgame 收藏</p>
        </div>
        <div style={{ display: 'none' }}></div>
        {menu && <ContextMenu x={menu.x} y={menu.y} items={menu.items} onClose={() => setMenu(null)} />}
      </>
    );
  }

  return (
    <>
      <div
        className={`game-grid ${state.filters.view === 'grid' ? 'grid-view' : 'list-view'}`}
        onContextMenu={handleGridContextMenu}
      >
        {pagedGames.map(game => (
          <div
            key={game.id}
            onClick={() => !state.batchMode && onShowDetail(game.id)}
          >
            <GameCard game={game} onContextMenu={(e) => handleGameContextMenu(e, game)} />
          </div>
        ))}
      </div>
      <Pagination totalItems={filtered.length} />
      {menu && <ContextMenu x={menu.x} y={menu.y} items={menu.items} onClose={() => setMenu(null)} />}
    </>
  );
}