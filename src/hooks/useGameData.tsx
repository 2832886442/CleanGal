import { createContext, useContext, useReducer, useCallback, ReactNode } from 'react';

export interface Game {
  id: string;
  name: string;
  alias?: string;
  category: string;
  tags: string[];
  cover?: string;
  path: string;
  executable: string;
  arguments?: string;
  play_time: number;
  last_played: number;
  last_play?: string | number | null;
  added_at: number;
  favorite: boolean;
  screenshots: string[];
  status?: string;
  description?: string;
}

interface GameFilters {
  category: string;
  tag: string | null;
  search: string;
  view: string;
  favorites: boolean;
}

interface GameState {
  games: Game[];
  activeNav: string;
  filters: GameFilters;
  sort: string;
  batchMode: boolean;
  selectedIds: string[];
  runningIds: string[];
  currentPage: number;
  pageSize: number;
  customCategories: string[];
  tagSearchKeyword: string;
  loading: string | null;
  loadingAborted?: boolean;
}

interface GameAction {
  type: string;
  payload?: unknown;
}

const GameContext = createContext<{
  state: GameState;
  dispatch: React.Dispatch<GameAction>;
  getFilteredGames: () => Game[];
  getCategories: () => Record<string, number>;
  getTags: () => Record<string, number>;
} | null>(null);

const getDefaultNav = () => {
  const defaultView = localStorage.getItem('default-view') || 'grid';
  return defaultView === 'list' ? 'all' : 'all';
};

const initialState: GameState = {
  games: [],
  activeNav: getDefaultNav(),
  filters: { 
    category: 'all', 
    tag: null, 
    search: '', 
    view: localStorage.getItem('default-view') || 'grid', 
    favorites: false 
  },
  sort: localStorage.getItem('sort') || 'name-asc',
  batchMode: false,
  selectedIds: [],
  runningIds: [],
  currentPage: 1,
  pageSize: parseInt(localStorage.getItem('pageSize') || '24', 10),
  customCategories: [],
  tagSearchKeyword: '',
  loading: null,
};

function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'SET_GAMES':
      return { ...state, games: action.payload as Game[] };
    case 'SET_ACTIVE_NAV':
      return { ...state, activeNav: action.payload as string };
    case 'SET_FILTER':
      return { ...state, filters: { ...state.filters, ...(action.payload as Partial<GameFilters>) }, currentPage: 1 };
    case 'SET_VIEW':
      return { ...state, filters: { ...state.filters, view: action.payload as string } };
    case 'SET_SORT':
      localStorage.setItem('sort', action.payload as string);
      return { ...state, sort: action.payload as string };
    case 'SET_PAGE':
      return { ...state, currentPage: action.payload as number };
    case 'SET_PAGE_SIZE':
      localStorage.setItem('pageSize', String(action.payload));
      return { ...state, pageSize: action.payload as number, currentPage: 1 };
    case 'TOGGLE_BATCH':
      return { ...state, batchMode: !state.batchMode, selectedIds: [] };
    case 'EXIT_BATCH':
      return { ...state, batchMode: false, selectedIds: [] };
    case 'TOGGLE_SELECT':
      const id = action.payload as string;
      const selected = state.selectedIds.includes(id)
        ? state.selectedIds.filter(s => s !== id)
        : [...state.selectedIds, id];
      return { ...state, selectedIds: selected };
    case 'SELECT_ALL':
      return { ...state, selectedIds: action.payload as string[] };
    case 'SET_RUNNING':
      return { ...state, runningIds: action.payload as string[] };
    case 'ADD_RUNNING':
      return { ...state, runningIds: [...state.runningIds, action.payload as string] };
    case 'REMOVE_RUNNING':
      return { ...state, runningIds: state.runningIds.filter(id => id !== action.payload) };
    case 'SET_CUSTOM_CATEGORIES':
      return { ...state, customCategories: action.payload as string[] };
    case 'SET_TAG_SEARCH':
      return { ...state, tagSearchKeyword: action.payload as string };
    case 'SET_LOADING':
      return { ...state, loading: action.payload as string | null, loadingAborted: false };
    case 'CANCEL_LOADING':
      return { ...state, loading: null, loadingAborted: true };
    case 'UPDATE_GAME':
      return {
        ...state,
        games: state.games.map(g =>
          g.id === (action.payload as Game).id ? { ...g, ...(action.payload as Game) } : g
        ),
      };
    case 'REMOVE_GAME':
      return {
        ...state,
        games: state.games.filter(g => g.id !== action.payload),
      };
    case 'BATCH_UPDATE_CATEGORY':
      const payload = action.payload as { gameIds: string[], category: string };
      return {
        ...state,
        games: state.games.map(g =>
          payload.gameIds.includes(g.id)
            ? { ...g, category: payload.category }
            : g
        ),
      };
    default:
      return state;
  }
}

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(gameReducer, initialState);

  const getFilteredGames = useCallback((): Game[] => {
    let list = state.games;
    if (state.filters.favorites) {
      list = list.filter(g => g.favorite);
    }
    if (state.filters.category !== 'all') {
      list = list.filter(g => g.category === state.filters.category);
    }
    if (state.filters.tag) {
      const tagFilter = state.filters.tag;
      list = list.filter(g => g.tags.includes(tagFilter));
    }
    if (state.filters.search.trim()) {
      const kw = state.filters.search.trim().toLowerCase();
      list = list.filter(g =>
        g.name.toLowerCase().includes(kw) ||
        (g.alias && g.alias.toLowerCase().includes(kw))
      );
    }
    const sorted = [...list];
    switch (state.sort) {
      case 'name-asc': sorted.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'zh-CN')); break;
      case 'name-desc': sorted.sort((a, b) => (b.name || '').localeCompare(a.name || '', 'zh-CN')); break;
      case 'play-desc': sorted.sort((a, b) => (b.play_time || 0) - (a.play_time || 0)); break;
      case 'play-asc': sorted.sort((a, b) => (a.play_time || 0) - (b.play_time || 0)); break;
      case 'last-desc': sorted.sort((a, b) => (b.last_played || 0) - (a.last_played || 0)); break;
      case 'added-desc': sorted.sort((a, b) => (b.added_at || Number(b.id) || 0) - (a.added_at || Number(a.id) || 0)); break;
      default: break;
    }
    return sorted;
  }, [state.games, state.filters, state.sort]);

  const getCategories = useCallback((): Record<string, number> => {
    const cats: Record<string, number> = {};
    state.games.forEach(g => { cats[g.category] = (cats[g.category] || 0) + 1; });
    state.customCategories.forEach(c => { if (!cats[c]) cats[c] = 0; });
    return cats;
  }, [state.games, state.customCategories]);

  const getTags = useCallback((): Record<string, number> => {
    const tags: Record<string, number> = {};
    state.games.forEach(g => {
      g.tags.forEach(t => { tags[t] = (tags[t] || 0) + 1; });
    });
    return tags;
  }, [state.games]);

  return (
    <GameContext.Provider
      value={{ state, dispatch, getFilteredGames, getCategories, getTags }}
    >
      {children}
    </GameContext.Provider>
  );
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used within GameProvider');
  return ctx;
}