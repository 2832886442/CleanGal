import { useState, useCallback, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import Icon from './Icon';
import { showToast } from './Toast';

interface ScanResult {
  folder_name: string;
  folder_path: string;
  exe_files: string[];
}

interface PendingGame {
  folder_name: string;
  folder_path: string;
  selected_exe: string;
  name_cn?: string;
  summary?: string;
  cover?: string;
  tags?: string[];
}

interface BangumiResult {
  id: number;
  name: string;
  name_cn?: string;
  image?: string;
  image_large?: string;
  summary?: string;
  date?: string;
  score?: number;
  rank?: number;
}

interface FetchBangumiGameResult {
  name?: string;
  name_cn?: string;
  summary?: string;
  cover?: string;
  tags?: string[];
  date?: string;
}

interface ImportGameModalProps {
  onClose: () => void;
  onSaved?: () => Promise<void>;
}

export default function ImportGameModal({ onClose, onSaved }: ImportGameModalProps) {
  const [selectedFolder, setSelectedFolder] = useState('');
  const [scanResults, setScanResults] = useState<ScanResult[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState('');
  const [selectedExes, setSelectedExes] = useState<Record<number, string>>({});
  const [pendingGames, setPendingGames] = useState<PendingGame[]>([]);
  const [isAdding, setIsAdding] = useState(false);

  const [showBgmModal, setShowBgmModal] = useState(false);
  const [bgmKeyword, setBgmKeyword] = useState('');
  const [bgmResults, setBgmResults] = useState<BangumiResult[]>([]);
  const [bgmLoading, setBgmLoading] = useState(false);
  const [bgmSelectingId, setBgmSelectingId] = useState<number | null>(null);
  const [currentEditIndex, setCurrentEditIndex] = useState<number | null>(null);
  const bgmSearchKwRef = useRef('');

  const handleBrowse = useCallback(async () => {
    const result = await invoke<string>('pick_folder', { title: '选择游戏文件夹' });

    if (result) {
      setSelectedFolder(result);
      setScanResults([]);
      setError('');
      setSelectedExes({});
      setPendingGames([]);
    }
  }, []);

  const handleScan = useCallback(async () => {
    if (!selectedFolder) {
      setError('请先选择文件夹');
      return;
    }

    setIsScanning(true);
    setError('');

    try {
      const results = await invoke<ScanResult[]>('scan_game_folder', { folder: selectedFolder });
      setScanResults(results);
      setSelectedExes({});
      setPendingGames([]);
    } catch (e) {
      setError(typeof e === 'string' ? e : '扫描失败');
    } finally {
      setIsScanning(false);
    }
  }, [selectedFolder]);

  const handleExeSelect = useCallback((index: number, exe: string) => {
    const result = scanResults[index];
    if (!result) return;

    const currentSelected = selectedExes[index];
    if (currentSelected === exe) {
      setSelectedExes(prev => {
        const newPrev = { ...prev };
        delete newPrev[index];
        return newPrev;
      });
      setPendingGames(prev => prev.filter(g => g.folder_path !== result.folder_path));
    } else {
      setSelectedExes(prev => ({
        ...prev,
        [index]: exe,
      }));

      const existingGame = pendingGames.find(g => g.folder_path === result.folder_path);
      const pendingGame: PendingGame = {
        folder_name: result.folder_name,
        folder_path: result.folder_path,
        selected_exe: exe,
        name_cn: existingGame?.name_cn,
        summary: existingGame?.summary,
        cover: existingGame?.cover,
        tags: existingGame?.tags,
      };

      setPendingGames(prev => {
        const exists = prev.some(g => g.folder_path === result.folder_path);
        if (exists) {
          return prev.map(g =>
            g.folder_path === result.folder_path ? pendingGame : g
          );
        }
        return [...prev, pendingGame];
      });
    }
  }, [scanResults, selectedExes, pendingGames]);

  const handleOpenBgmEdit = useCallback((index: number) => {
    setCurrentEditIndex(index);
    const result = scanResults[index];
    if (result) {
      setBgmKeyword(result.folder_name);
      bgmSearchKwRef.current = result.folder_name;
    }
    setShowBgmModal(true);
    setBgmResults([]);
  }, [scanResults]);

  const handleBgmSearch = useCallback(async () => {
    const kw = bgmKeyword.trim();
    if (!kw) {
      setError('请输入游戏名称');
      return;
    }
    setBgmLoading(true);
    setBgmResults([]);
    bgmSearchKwRef.current = kw;
    try {
      const list = await invoke<BangumiResult[]>('search_bangumi', { keyword: kw });
      setBgmResults(list || []);
    } catch (e) {
      setError(typeof e === 'string' ? e : 'Bangumi 搜索失败');
    } finally {
      setBgmLoading(false);
    }
  }, [bgmKeyword]);

  const handleBgmSelect = useCallback(async (subjectId: number) => {
    if (bgmSelectingId !== null) return;
    setBgmSelectingId(subjectId);

    if (currentEditIndex === null) {
      setBgmSelectingId(null);
      return;
    }

    const kw = bgmSearchKwRef.current || null;

    try {
      const FETCH_TIMEOUT_MS = 15_000;
      let data: FetchBangumiGameResult | null = null;
      try {
        const result = await Promise.race([
          invoke<FetchBangumiGameResult>('fetch_bangumi_game', { subjectId, keyword: kw }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('获取超时(15s)')), FETCH_TIMEOUT_MS)
          ),
        ]);
        data = result;
      } catch (fetchErr) {
        console.warn('[ImportGameModal] fetch_bangumi_game failed, trying fallback:', fetchErr);
        const cached = bgmResults.find(item => item.id === subjectId);
        if (cached && (cached.summary || cached.image_large || cached.image)) {
          let coverBase64 = '';
          const coverUrl = cached.image_large || cached.image;
          if (coverUrl) {
            try {
              coverBase64 = await Promise.race([
                invoke<string>('download_bangumi_cover', { imageUrl: coverUrl }),
                new Promise<never>((_, reject) =>
                  setTimeout(() => reject(new Error('封面下载超时')), 10_000)
                ),
              ]);
            } catch {
              coverBase64 = '';
            }
          }
          data = {
            name: cached.name || '',
            name_cn: cached.name_cn || '',
            summary: cached.summary || '',
            cover: coverBase64,
            tags: [],
            date: cached.date || '',
          };
        }
      }

      if (data) {
        const targetResult = scanResults[currentEditIndex!];
        if (targetResult) {
          setPendingGames(prev => {
            const exists = prev.some(g => g.folder_path === targetResult.folder_path);
            if (exists) {
              return prev.map(g => {
                if (g.folder_path === targetResult.folder_path) {
                  return {
                    ...g,
                    name_cn: data.name_cn || data.name || g.folder_name,
                    summary: data.summary || undefined,
                    cover: data.cover || undefined,
                    tags: data.tags || undefined,
                  };
                }
                return g;
              });
            } else {
              return [...prev, {
                folder_name: targetResult.folder_name,
                folder_path: targetResult.folder_path,
                selected_exe: selectedExes[currentEditIndex!] || '',
                name_cn: data.name_cn || data.name || targetResult.folder_name,
                summary: data.summary || undefined,
                cover: data.cover || undefined,
                tags: data.tags || undefined,
              }];
            }
          });
        }
      }
    } catch (e) {
      console.error('Bangumi fetch failed:', e);
    } finally {
      setBgmSelectingId(null);
      setShowBgmModal(false);
    }
  }, [currentEditIndex, scanResults, bgmResults, selectedExes]);

  const handleAddAll = useCallback(async () => {
    if (pendingGames.length === 0) {
      return;
    }

    setIsAdding(true);

    try {
      for (const game of pendingGames) {
        const gameId = Date.now().toString() + Math.random().toString(36).substring(2, 9);
        let coverData = '';
        if (game.cover) {
          coverData = game.cover;
        }

        await invoke('add_game', {
          game: {
            id: gameId,
            name: game.name_cn || game.folder_name,
            alias: '',
            category: '未分类',
            tags: game.tags || [],
            cover: coverData,
            path: `${game.folder_path}\\${game.selected_exe}`,
            executable: game.selected_exe,
            arguments: '',
            play_time: 0,
            last_played: 0,
            last_play: null,
            added_at: Date.now(),
            favorite: false,
            screenshots: [],
            status: '未游玩',
            description: game.summary || '',
          },
        });
      }

      const count = pendingGames.length;
      setPendingGames([]);
      setScanResults([]);
      setSelectedExes({});

      if (onSaved) {
        await onSaved();
      }
      showToast('success', `成功添加 ${count} 个游戏！`);
    } catch (e) {
      setError(typeof e === 'string' ? e : '添加游戏失败');
    } finally {
      setIsAdding(false);
    }
  }, [pendingGames, onSaved]);

  const handleClose = useCallback(() => {
    onClose();
  }, [onClose]);

  return (
    <>
      <div className="modal-overlay" style={{ pointerEvents: 'auto' }}>
        <div className="modal modal-lg" style={{ display: 'flex', flexDirection: 'column', maxHeight: '85vh' }}>
          <button className="modal-close" onClick={handleClose}>
            <Icon name="x" size={16} />
          </button>

          <div className="modal-header">
            <h3>
              <Icon name="folder-plus" size={18} />
              导入游戏库
            </h3>
          </div>

          <div className="modal-body" style={{ flex: 1, overflowY: 'auto', paddingBottom: '16px' }}>
            <div className="form-group">
              <label>游戏文件夹</label>
              <div className="form-path-input">
                <input
                  type="text"
                  className="form-input"
                  value={selectedFolder}
                  readOnly
                  placeholder="请选择包含游戏的文件夹"
                />
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleBrowse}>
                  <Icon name="folder-open" size={14} />
                  浏览
                </button>
              </div>
            </div>

            {error && (
              <div style={{ color: '#ef4444', fontSize: '12px', marginBottom: '12px' }}>
                {error}
              </div>
            )}

            <button
              className="btn btn-primary"
              onClick={handleScan}
              disabled={isScanning || !selectedFolder}
              style={{ width: '100%', marginBottom: '16px' }}
            >
              {isScanning ? (
                <>
                  <Icon name="refresh-cw" size={14} className="spin" />
                  扫描中...
                </>
              ) : (
                <>
                  <Icon name="search" size={14} />
                  开始扫描
                </>
              )}
            </button>

            {scanResults.length > 0 && (
              <div className="scan-results" style={{ marginBottom: '16px' }}>
                <h4 style={{ marginBottom: '12px', fontSize: '14px', fontWeight: 600 }}>
                  扫描结果 ({scanResults.length} 个目录)
                </h4>
                <div style={{ maxHeight: '400px', overflowY: 'auto', border: '1px solid var(--border-default)', borderRadius: 'var(--radius-md)', padding: '8px' }}>
                  {scanResults.map((result, index) => {
                    const isSelected = !!selectedExes[index];
                    const pendingGame = pendingGames.find(g => g.folder_path === result.folder_path);
                    const hasBangumiData = pendingGame && (pendingGame.name_cn || pendingGame.summary || pendingGame.cover);

                    return (
                      <div
                        key={index}
                        style={{
                          background: isSelected ? 'var(--accent-bg)' : 'var(--bg-card)',
                          border: `1px solid ${isSelected ? 'var(--accent)' : 'var(--border-default)'}`,
                          borderRadius: 'var(--radius-md)',
                          padding: '12px',
                          marginBottom: '8px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                        }}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                            <Icon name="folder" size={16} style={{ color: '#f59e0b' }} />
                            <span style={{ fontWeight: 600 }}>{result.folder_name}</span>
                            {hasBangumiData && (
                              <span title="已填充 Bangumi 数据">
                                <Icon name="check-check" size={14} style={{ color: '#22c55e' }} />
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px' }}>
                            {result.folder_path}
                          </div>
                          {result.exe_files.length > 0 ? (
                            <div>
                              <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                                可执行文件:
                              </span>
                              <div style={{ marginTop: '4px', display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                {result.exe_files.map((exe, exeIndex) => (
                                  <span
                                    key={exeIndex}
                                    style={{
                                      padding: '2px 8px',
                                      background: selectedExes[index] === exe ? 'var(--accent)' : 'var(--bg-input)',
                                      color: selectedExes[index] === exe ? '#fff' : 'var(--text-primary)',
                                      borderRadius: 'var(--radius-sm)',
                                      fontSize: '12px',
                                      cursor: 'pointer',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                      userSelect: 'none',
                                    }}
                                    onClick={() => handleExeSelect(index, exe)}
                                  >
                                    <Icon name={selectedExes[index] === exe ? 'check' : 'circle'} size={12} />
                                    {exe}
                                  </span>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                              未找到可执行文件
                            </span>
                          )}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginLeft: '12px', flexShrink: 0 }}>
                          {isSelected && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleOpenBgmEdit(index)}
                              title="通过 Bangumi 修改游戏信息"
                            >
                              <Icon name="edit" size={12} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {scanResults.length === 0 && selectedFolder && !isScanning && !error && (
              <div className="empty-state" style={{ padding: '24px 0', textAlign: 'center' }}>
                <Icon name="folder-search" size={32} style={{ color: 'var(--text-muted)', marginBottom: '8px' }} />
                <p style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>
                  点击"开始扫描"按钮检测文件夹中的游戏
                </p>
              </div>
            )}
          </div>

          <div className="form-actions" style={{ borderTop: '1px solid var(--border-default)', padding: '12px 24px', background: 'var(--bg-elevated)' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleAddAll}
              disabled={pendingGames.length === 0 || isAdding}
              style={{ marginRight: 'auto' }}
            >
              {isAdding ? (
                <>
                  <Icon name="refresh-cw" size={14} className="spin" />
                  添加中...
                </>
              ) : (
                <>
                  <Icon name="plus-circle" size={14} />
                  全部添加 ({pendingGames.length})
                </>
              )}
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleClose}>
              关闭
            </button>
          </div>
        </div>
      </div>

      {showBgmModal && (
        <div className="modal-overlay" style={{ pointerEvents: 'auto' }}>
          <div className="modal modal-lg" style={{ maxHeight: '80vh' }}>
            <button className="modal-close" onClick={() => setShowBgmModal(false)}>
              <Icon name="x" size={16} />
            </button>

            <div className="modal-header">
              <h3>
                <Icon name="search" size={18} />
                从 Bangumi 搜索游戏
              </h3>
            </div>

            <div className="modal-body" style={{ overflowY: 'auto', maxHeight: 'calc(80vh - 140px)' }}>
              <div className="bgm-section">
                <div className="bgm-notice">
                  <span className="notice-icon"><Icon name="info" size={14} /></span>
                  <span>Bangumi 为境外网站,请确保已开启科学上网工具,否则搜索功能可能无法正常使用。</span>
                </div>
                <div className="bgm-search-bar">
                  <input
                    type="text"
                    className="form-input"
                    placeholder="在 Bangumi 搜索游戏..."
                    value={bgmKeyword}
                    onChange={(e) => setBgmKeyword(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleBgmSearch(); }}
                  />
                  <button type="button" className="btn btn-primary btn-sm" onClick={handleBgmSearch}>
                    <Icon name="search" size={14} />
                    搜索
                  </button>
                </div>

                {bgmLoading && (
                  <div className="bgm-loading" style={{ padding: '16px', textAlign: 'center' }}>
                    <Icon name="refresh-cw" size={14} className="spin" /> 正在搜索...
                  </div>
                )}

                {bgmResults.length > 0 && (
                  <div className="bgm-results" style={{ maxHeight: '300px', overflowY: 'auto', marginTop: '12px' }}>
                    {bgmResults.map((item, idx) => {
                      const isSelecting = bgmSelectingId === item.id;
                      const isDisabled = bgmSelectingId !== null;
                      return (
                        <div
                          key={idx}
                          className={`bgm-result-item${isSelecting ? ' bgm-result-selecting' : ''}`}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                            padding: '12px',
                            border: '1px solid var(--border-default)',
                            borderRadius: 'var(--radius-md)',
                            marginBottom: '8px',
                            cursor: isDisabled ? 'not-allowed' : 'pointer',
                            opacity: isDisabled && !isSelecting ? 0.5 : 1,
                          }}
                          onClick={() => !isDisabled && handleBgmSelect(item.id)}
                        >
                          {item.image && (
                            <img
                              className="bgm-result-cover"
                              src={item.image}
                              alt=""
                              style={{ width: '50px', height: '66px', objectFit: 'cover', borderRadius: 'var(--radius-sm)' }}
                            />
                          )}
                          <div className="bgm-result-info" style={{ flex: 1, minWidth: 0 }}>
                            <div className="bgm-result-title" style={{ fontWeight: 600 }}>
                              {item.name_cn || item.name}
                            </div>
                            {item.name !== item.name_cn && (
                              <div className="bgm-result-subtitle" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                                {item.name}
                              </div>
                            )}
                            <div className="bgm-result-meta" style={{ display: 'flex', gap: '12px', marginTop: '4px' }}>
                              {item.date && (
                                <span style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                  <Icon name="clock" size={12} /> {item.date}
                                </span>
                              )}
                              {item.score !== undefined && item.score > 0 && (
                                <span style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                  <Icon name="star" size={12} color="#fbbf24" /> {item.score.toFixed(1)}
                                </span>
                              )}
                            </div>
                          </div>
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={(e) => { e.stopPropagation(); if (!isDisabled) handleBgmSelect(item.id); }}
                            disabled={isDisabled}
                          >
                            {isSelecting ? (
                              <>
                                <Icon name="refresh-cw" size={12} className="spin" />
                              </>
                            ) : (
                              <Icon name="check" size={12} />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {bgmResults.length === 0 && !bgmLoading && bgmKeyword.trim() && (
                  <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    <Icon name="alert-circle" size={24} style={{ marginBottom: '8px' }} />
                    <p>未找到相关游戏</p>
                  </div>
                )}
              </div>
            </div>

            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setShowBgmModal(false)}>
                取消
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

