import { useState, useMemo } from 'react';
import { useGame } from '../hooks/useGameData';
import { escapeHtml } from '../utils';
import { showToast } from './Toast';
import Modal from './Modal';
import Icon from './Icon';

export default function CategoryManager({ onClose }: { onClose: () => void }) {
  const { state, dispatch, getCategories } = useGame();
  const categories = useMemo(() => getCategories(), [getCategories]);
  const [newCatName, setNewCatName] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const handleAdd = () => {
    const name = newCatName.trim();
    if (!name) { showToast('warning', '请输入分类名称'); return; }
    if (Object.keys(categories).includes(name)) { showToast('warning', '分类已存在'); return; }
    const newCats = [...state.customCategories, name];
    dispatch({ type: 'SET_CUSTOM_CATEGORIES', payload: newCats });
    setNewCatName('');
    showToast('success', '分类已添加');
  };

  const handleStartRename = (cat: string) => {
    setRenaming(cat);
    setRenameValue(cat);
  };

  const handleRename = () => {
    if (!renaming) return;
    const newName = renameValue.trim();
    if (!newName) { showToast('warning', '请输入分类名称'); return; }
    if (newName === renaming) { setRenaming(null); return; }
    if (Object.keys(categories).includes(newName)) { showToast('warning', '分类已存在'); return; }
    const newCats = state.customCategories.map(c => c === renaming ? newName : c);
    dispatch({ type: 'SET_CUSTOM_CATEGORIES', payload: newCats });
    dispatch({ type: 'BATCH_UPDATE_CATEGORY', payload: { gameIds: state.games.filter(g => g.category === renaming).map(g => g.id), category: newName } });
    setRenaming(null);
    showToast('success', '分类已重命名');
  };

  const handleDelete = (cat: string) => {
    if (!confirm(`确定要删除分类"${cat}"吗?相关游戏将移至"未分类"`)) return;
    const newCats = state.customCategories.filter(c => c !== cat);
    dispatch({ type: 'SET_CUSTOM_CATEGORIES', payload: newCats });
    dispatch({ type: 'BATCH_UPDATE_CATEGORY', payload: { gameIds: state.games.filter(g => g.category === cat).map(g => g.id), category: '未分类' } });
    showToast('success', '分类已删除');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      if (renaming) {
        handleRename();
      } else {
        handleAdd();
      }
    } else if (e.key === 'Escape') {
      setRenaming(null);
    }
  };

  return (
    <Modal onClose={onClose} title="管理分类" icon="folder-tree" size="sm">
      <div className="cat-manager">
        <div className="cat-manager-add">
          <input type="text" className="form-input" value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="输入新分类名称" onKeyDown={handleKeyDown} />
          <button className="btn btn-primary btn-sm" onClick={handleAdd}>
            <Icon name="plus" size={14} /> 添加
          </button>
        </div>
        <div className="cat-manager-list">
          {Object.keys(categories).sort().map(cat => (
            <div key={cat} className="cat-manager-item">
              {renaming === cat ? (
                <div className="cat-manager-rename">
                  <input type="text" className="form-input" value={renameValue} onChange={(e) => setRenameValue(e.target.value)} onKeyDown={handleKeyDown} autoFocus />
                  <button className="btn btn-primary btn-sm" onClick={handleRename}>确定</button>
                  <button className="btn btn-secondary btn-sm" onClick={() => setRenaming(null)}>取消</button>
                </div>
              ) : (
                <>
                  <span className="cat-manager-name">{escapeHtml(cat)}</span>
                  <span className="cat-manager-count">{categories[cat]}</span>
                  <div className="cat-manager-actions">
                    {!cat.startsWith('__') && (
                      <>
                        <button className="cat-manager-action-btn" onClick={() => handleStartRename(cat)} title="重命名">
                          <Icon name="edit" size={12} />
                        </button>
                        <button className="cat-manager-action-btn" onClick={() => handleDelete(cat)} title="删除">
                          <Icon name="trash-2" size={12} />
                        </button>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}