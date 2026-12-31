import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckSquare,
  Edit3,
  Folder,
  FolderOpen,
  Heart,
  ListEnd,
  ListMusic,
  ListPlus,
  ListStart,
  MoreVertical,
  MoveRight,
  Pause,
  Play,
  Plus,
  Repeat,
  Search,
  Settings,
  Shuffle,
  SkipBack,
  SkipForward,
  Square,
  Trash2,
  Volume2,
  Youtube,
} from 'lucide-react';
import { buildCrossfadePlan } from './audio/crossfadePlanner';
import { dualDeckEngine, PlaybackSnapshot } from './audio/dualDeckEngine';
import { AndroidCodeWorkspace } from './components/AndroidCodeWorkspace';
import { IosCodeWorkspace } from './components/IosCodeWorkspace';
import { PhpCodeWorkspace } from './components/PhpCodeWorkspace';
import { CrossfadeCurve } from './components/CrossfadeCurve';
import { PortalWorkspace } from './components/PortalWorkspace';
import { SettingsModal } from './components/SettingsModal';
import { YouTubePanel } from './components/YouTubePanel';
import {
  AppWorkspace,
  AudioTrack,
  BootstrapInfo,
  PlayerSettings,
  PlayerTab,
  Playlist,
  PortalUser,
} from './types/ulc';
import { formatBytes, formatDuration } from './utils/format';

const STORAGE_SETTINGS_KEY = 'ulc_player_settings_v1';
const STORAGE_PLAYLISTS_KEY = 'ulc_player_playlists_v1';

const DEFAULT_SETTINGS: PlayerSettings = {
  defaultFolder: '/Music/ULC Favoriler',
  hiddenFolders: [],
  transitionMode: 'smart',
  crossfadeDurationSec: 5,
  smartOptions: {
    matchBpmPriority: true,
    avoidTrackFadeOut: true,
    skipSilenceEdges: true,
  },
  backgroundPlayback: true,
  flavor: 'free',
  eeaRegion: true,
};

function loadSettings(): PlayerSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<PlayerSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadPlaylists(): Playlist[] {
  try {
    const raw = localStorage.getItem(STORAGE_PLAYLISTS_KEY);
    if (raw) return JSON.parse(raw) as Playlist[];
  } catch {
    // fallback
  }
  return [
    {
      id: 'pl_gece',
      name: 'Gece Sürüşü',
      trackIds: ['trk_gece_nabzi', 'trk_mavi_ufuk', 'trk_bant_kaydi'],
      createdAt: new Date().toISOString(),
    },
  ];
}

export default function App() {
  const [workspace, setWorkspace] = useState<AppWorkspace>('player');
  const [playerTab, setPlayerTab] = useState<PlayerTab>('folder');
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [settings, setSettings] = useState<PlayerSettings>(loadSettings);
  const [tracks, setTracks] = useState<AudioTrack[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>(loadPlaylists);

  // Playback state
  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(true);
  const [volume, setVolume] = useState(0.82);
  const [snapshot, setSnapshot] = useState<PlaybackSnapshot>({
    isPlaying: false,
    activeTrackId: null,
    incomingTrackId: null,
    positionMs: 0,
    durationMs: 0,
    deckAGain: 0,
    deckBGain: 0,
    crossfadeProgress: 0,
    isCrossfading: false,
  });

  // UI dialogs
  const [addToPlaylistTrackIds, setAddToPlaylistTrackIds] = useState<string[] | null>(null);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [renamingPlaylistId, setRenamingPlaylistId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [fileSearch, setFileSearch] = useState('');
  const [activeBrowserFolder, setActiveBrowserFolder] = useState<string | null>(null);
  const [selectedFileIds, setSelectedFileIds] = useState<string[]>([]);
  const [moveTargetFolder, setMoveTargetFolder] = useState('/Music/ULC Favoriler');
  const [moveModalIds, setMoveModalIds] = useState<string[] | null>(null);
  const [deleteConfirmIds, setDeleteConfirmIds] = useState<string[] | null>(null);
  const [trackMenuId, setTrackMenuId] = useState<string | null>(null);
  const [changeNextOpen, setChangeNextOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Portal & Auth (token kept strictly in React memory)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<PortalUser | null>(null);
  const [bootstrap, setBootstrap] = useState<BootstrapInfo | null>(null);

  const crossfadeTriggeredRef = useRef(false);

  const showToast = useCallback((text: string) => {
    setToast(text);
    setTimeout(() => {
      setToast((prev) => (prev === text ? null : prev));
    }, 2800);
  }, []);

  const refreshBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/bootstrap');
      if (res.ok) {
        const data = (await res.json()) as BootstrapInfo;
        setBootstrap(data);
      }
    } catch {
      // ignore
    }
  }, []);

  // Initialize studio WAV audio buffers and bootstrap status
  useEffect(() => {
    const initial = dualDeckEngine.buildInitialStudioTracks();
    setTracks(initial);
    setQueueIds(initial.filter((t) => t.folder === settings.defaultFolder).map((t) => t.id));
    setCurrentTrackId(initial[0]?.id ?? null);
    void refreshBootstrap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PLAYLISTS_KEY, JSON.stringify(playlists));
    } catch {
      // ignore
    }
  }, [playlists]);

  const allFolders = useMemo(() => {
    const set = new Set<string>([
      '/Music/ULC Favoriler',
      '/Music/Elektronik',
      '/Music/Akustik',
    ]);
    for (const t of tracks) set.add(t.folder);
    return Array.from(set).sort();
  }, [tracks]);

  const visibleFolders = useMemo(() => {
    return allFolders.filter(
      (folder) =>
        !settings.hiddenFolders.includes(folder) &&
        tracks.some((t) => t.folder === folder && (t.format === 'mp3' || t.format === 'wav'))
    );
  }, [allFolders, settings.hiddenFolders, tracks]);

  const defaultFolderTracks = useMemo(
    () =>
      tracks.filter(
        (t) =>
          t.folder === settings.defaultFolder && (t.format === 'mp3' || t.format === 'wav')
      ),
    [tracks, settings.defaultFolder]
  );

  const likedTracks = useMemo(() => tracks.filter((t) => t.liked), [tracks]);

  const currentTrack = useMemo(
    () => tracks.find((t) => t.id === currentTrackId) ?? null,
    [tracks, currentTrackId]
  );

  const getNextTrackId = useCallback(
    (fromId: string | null): string | null => {
      const pool = queueIds.length > 0 ? queueIds : tracks.map((t) => t.id);
      if (pool.length === 0) return null;
      if (shuffle && pool.length > 1) {
        const candidates = pool.filter((id) => id !== fromId);
        return candidates[Math.floor(Math.random() * candidates.length)] ?? pool[0];
      }
      const idx = fromId ? pool.indexOf(fromId) : -1;
      if (idx === -1) return pool[0];
      if (idx + 1 < pool.length) return pool[idx + 1];
      return repeat ? pool[0] : null;
    },
    [queueIds, tracks, shuffle, repeat]
  );

  const nextTrack = useMemo(() => {
    const nextId = getNextTrackId(currentTrackId);
    return tracks.find((t) => t.id === nextId) ?? null;
  }, [getNextTrackId, currentTrackId, tracks]);

  const activeCrossfadePlan = useMemo(() => {
    if (!currentTrack) return null;
    return buildCrossfadePlan({
      mode: settings.transitionMode,
      requestedDurationSec: settings.crossfadeDurationSec,
      outgoingDurationMs: currentTrack.durationMs,
      outgoing: currentTrack.analysis,
      incoming: nextTrack?.analysis ?? null,
      smartOptions: settings.smartOptions,
    });
  }, [currentTrack, nextTrack, settings]);

  useEffect(() => {
    dualDeckEngine.setPlan(activeCrossfadePlan);
  }, [activeCrossfadePlan]);

  const playTrack = useCallback(
    (trackId: string, newQueue?: string[]) => {
      crossfadeTriggeredRef.current = false;
      if (newQueue && newQueue.length > 0) {
        setQueueIds(newQueue);
      }
      setCurrentTrackId(trackId);
      dualDeckEngine.play(trackId, 0);
    },
    []
  );

  const triggerNextWithCrossfade = useCallback(() => {
    if (!currentTrackId || crossfadeTriggeredRef.current) return;
    const nextId = getNextTrackId(currentTrackId);
    if (!nextId || nextId === currentTrackId) {
      dualDeckEngine.stop();
      return;
    }
    const plan = activeCrossfadePlan;
    if (plan && plan.appliedMode !== 'off' && snapshot.isPlaying) {
      crossfadeTriggeredRef.current = true;
      dualDeckEngine.startCrossfadeTo(nextId, plan);
    } else {
      playTrack(nextId);
    }
  }, [currentTrackId, getNextTrackId, activeCrossfadePlan, snapshot.isPlaying, playTrack]);

  // Wire dual deck callbacks
  useEffect(() => {
    dualDeckEngine.setCallbacks({
      onSnapshot: (snap) => {
        setSnapshot(snap);
        if (snap.activeTrackId && snap.activeTrackId !== currentTrackId && !snap.isCrossfading) {
          setCurrentTrackId(snap.activeTrackId);
          crossfadeTriggeredRef.current = false;
        }
      },
      onCrossfadeTrigger: () => {
        if (!crossfadeTriggeredRef.current) {
          triggerNextWithCrossfade();
        }
      },
      onTrackEnded: () => {
        crossfadeTriggeredRef.current = false;
        if (!snapshot.isCrossfading) {
          const nextId = getNextTrackId(currentTrackId);
          if (nextId) {
            playTrack(nextId);
          } else {
            dualDeckEngine.stop();
          }
        }
      },
    });
  }, [currentTrackId, getNextTrackId, playTrack, snapshot.isCrossfading, triggerNextWithCrossfade]);

  const handleTogglePlay = () => {
    if (!currentTrackId) return;
    if (snapshot.isPlaying) {
      dualDeckEngine.pause();
    } else if (snapshot.activeTrackId === currentTrackId) {
      dualDeckEngine.resume();
    } else {
      playTrack(currentTrackId);
    }
  };

  const handlePrev = () => {
    if (snapshot.positionMs > 3000) {
      dualDeckEngine.seek(0);
      return;
    }
    const pool = queueIds.length > 0 ? queueIds : tracks.map((t) => t.id);
    if (pool.length === 0) return;
    const idx = currentTrackId ? pool.indexOf(currentTrackId) : 0;
    const prevIdx = idx <= 0 ? pool.length - 1 : idx - 1;
    playTrack(pool[prevIdx]);
  };

  const handleNext = () => {
    const nextId = getNextTrackId(currentTrackId);
    if (nextId) playTrack(nextId);
  };

  const setUpNext = useCallback(
    (trackId: string) => {
      setQueueIds((prev) => {
        const base = prev.length > 0 ? [...prev] : tracks.map((t) => t.id);
        const filtered = base.filter((id) => id !== trackId);
        const currentIdx = currentTrackId ? filtered.indexOf(currentTrackId) : -1;
        const insertAt = currentIdx >= 0 ? currentIdx + 1 : 0;
        filtered.splice(insertAt, 0, trackId);
        return filtered;
      });
      setShuffle(false);
      const t = tracks.find((item) => item.id === trackId);
      setChangeNextOpen(false);
      setTrackMenuId(null);
      if (t) showToast(`"${t.title}" sıradaki parça olarak ayarlandı.`);
    },
    [currentTrackId, tracks, showToast]
  );

  const appendToQueue = useCallback(
    (trackId: string) => {
      setQueueIds((prev) => {
        const base = prev.length > 0 ? [...prev] : tracks.map((t) => t.id);
        if (base.includes(trackId)) {
          return [...base.filter((id) => id !== trackId), trackId];
        }
        return [...base, trackId];
      });
      const t = tracks.find((item) => item.id === trackId);
      setTrackMenuId(null);
      if (t) showToast(`"${t.title}" sıraya eklendi.`);
    },
    [tracks, showToast]
  );

  const toggleLike = (trackId: string) => {
    setTracks((prev) => prev.map((t) => (t.id === trackId ? { ...t, liked: !t.liked } : t)));
  };

  const addTracksToPlaylist = (playlistId: string, trackIds: string[]) => {
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        const merged = Array.from(new Set([...pl.trackIds, ...trackIds]));
        return { ...pl, trackIds: merged };
      })
    );
    setAddToPlaylistTrackIds(null);
    setSelectedFileIds([]);
    showToast('Parçalar listeye eklendi.');
  };

  const createPlaylist = () => {
    const name = newPlaylistName.trim();
    if (!name) return;
    const pl: Playlist = {
      id: `pl_${Date.now()}`,
      name,
      trackIds: [],
      createdAt: new Date().toISOString(),
    };
    setPlaylists((prev) => [...prev, pl]);
    setNewPlaylistName('');
    showToast(`"${name}" listesi oluşturuldu.`);
  };

  const movePlaylistOrder = (id: string, dir: -1 | 1) => {
    setPlaylists((prev) => {
      const idx = prev.findIndex((p) => p.id === id);
      if (idx === -1) return prev;
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const filteredBrowserTracks = useMemo(() => {
    const q = fileSearch.trim().toLowerCase();
    return tracks.filter((t) => {
      if (settings.hiddenFolders.includes(t.folder)) return false;
      if (activeBrowserFolder && t.folder !== activeBrowserFolder) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.fileName.toLowerCase().includes(q) ||
        t.folder.toLowerCase().includes(q)
      );
    });
  }, [tracks, settings.hiddenFolders, activeBrowserFolder, fileSearch]);

  const confirmMoveTracks = () => {
    if (!moveModalIds || moveModalIds.length === 0) return;
    setTracks((prev) =>
      prev.map((t) => (moveModalIds.includes(t.id) ? { ...t, folder: moveTargetFolder } : t))
    );
    setMoveModalIds(null);
    setSelectedFileIds([]);
    showToast(`${moveModalIds.length} dosya taşındı.`);
  };

  const confirmDeleteTracks = () => {
    if (!deleteConfirmIds || deleteConfirmIds.length === 0) return;
    const toDelete = new Set(deleteConfirmIds);
    setTracks((prev) => prev.filter((t) => !toDelete.has(t.id)));
    setPlaylists((prev) =>
      prev.map((pl) => ({ ...pl, trackIds: pl.trackIds.filter((id) => !toDelete.has(id)) }))
    );
    if (currentTrackId && toDelete.has(currentTrackId)) {
      dualDeckEngine.stop();
      setCurrentTrackId(null);
    }
    setDeleteConfirmIds(null);
    setSelectedFileIds([]);
    showToast(`${toDelete.size} dosya kaldırıldı.`);
  };

  const progressRatio =
    snapshot.durationMs > 0 ? Math.min(1, snapshot.positionMs / snapshot.durationMs) : 0;

  return (
    <div className="min-h-screen bg-[#0E1116] text-[#F2F4F8] flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-[#0E1116]/95 backdrop-blur-md border-b border-[#2A3242]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setWorkspace('player')}
            className="font-display text-lg font-bold tracking-tight text-[#F2F4F8] whitespace-nowrap shrink-0"
          >
            ULC Player
          </button>

          <nav className="flex items-center gap-6 text-sm font-medium">
            {[
              { id: 'player' as const, label: 'Oynatıcı' },
              { id: 'portal' as const, label: 'Web Portal' },
              { id: 'android' as const, label: 'Android Kod' },
              { id: 'ios' as const, label: 'iOS Kod' },
              { id: 'php' as const, label: 'PHP Panel' },
            ].map((item) => {
              const active = workspace === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setWorkspace(item.id)}
                  className={`min-h-[48px] px-1 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    active
                      ? 'border-[#FFB020] text-[#F2F4F8]'
                      : 'border-transparent text-[#9AA3B2] hover:text-[#F2F4F8]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#2A3242] bg-[#1A1F29] px-3.5 text-sm font-medium text-[#F2F4F8] hover:border-[#FFB020] transition-colors whitespace-nowrap shrink-0"
              aria-label="Ayarlar"
            >
              <Settings className="w-4 h-4 text-[#FFB020]" />
              <span className="hidden sm:inline">Ayarlar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className={`flex-1 ${workspace === 'player' ? 'pb-48 lg:pb-44' : 'pb-12'}`}>
        {workspace === 'player' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
            {/* Left Primary Player Area */}
            <div className="space-y-5 min-w-0">
              {/* TAB 1: KLASÖR */}
              {playerTab === 'folder' && (
                <section className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-xs text-[#9AA3B2] truncate">{settings.defaultFolder}</p>
                      <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F2F4F8] tracking-tight">
                        Varsayılan Klasör
                      </h1>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (defaultFolderTracks.length === 0) return;
                          playTrack(
                            defaultFolderTracks[0].id,
                            defaultFolderTracks.map((t) => t.id)
                          );
                        }}
                        className="min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-[#FFB020] px-5 text-sm font-semibold text-[#0E1116] hover:bg-[#FFC14D] transition-colors whitespace-nowrap shrink-0"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        Tümünü Çal
                      </button>
                      <button
                        type="button"
                        onClick={() => setShuffle((v) => !v)}
                        className={`min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl border transition-colors ${
                          shuffle
                            ? 'border-[#4CC9F0] bg-[#4CC9F0]/15 text-[#4CC9F0]'
                            : 'border-[#2A3242] bg-[#1A1F29] text-[#9AA3B2] hover:text-[#F2F4F8]'
                        }`}
                        aria-label="Karıştır"
                        aria-pressed={shuffle}
                      >
                        <Shuffle className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRepeat((v) => !v)}
                        className={`min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl border transition-colors ${
                          repeat
                            ? 'border-[#FFB020] bg-[#FFB020]/15 text-[#FFB020]'
                            : 'border-[#2A3242] bg-[#1A1F29] text-[#9AA3B2] hover:text-[#F2F4F8]'
                        }`}
                        aria-label="Tekrar"
                        aria-pressed={repeat}
                      >
                        <Repeat className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  {defaultFolderTracks.length === 0 ? (
                    <div className="rounded-2xl border border-[#2A3242] bg-[#1A1F29] p-8 text-center">
                      <p className="text-sm text-[#9AA3B2]">
                        Seçili klasörde .mp3 veya .wav dosyası bulunmuyor.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#2A3242] rounded-2xl border border-[#2A3242] bg-[#1A1F29]">
                      {defaultFolderTracks.map((track) => {
                        const isActive = currentTrackId === track.id;
                        return (
                          <div
                            key={track.id}
                            className={`flex items-center gap-3 px-4 py-3 transition-colors ${
                              isActive ? 'bg-[#FFB020]/8' : 'hover:bg-[#222936]/50'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                playTrack(
                                  track.id,
                                  defaultFolderTracks.map((t) => t.id)
                                )
                              }
                              className="flex items-center gap-3.5 min-w-0 flex-1 text-left min-h-[48px]"
                            >
                              <img
                                src={track.coverUrl}
                                alt={track.title}
                                referrerPolicy="no-referrer"
                                className="w-12 h-12 rounded-xl object-cover shrink-0 bg-[#0E1116]"
                              />
                              <div className="min-w-0 flex-1">
                                <p
                                  className={`text-sm font-semibold truncate ${
                                    isActive ? 'text-[#FFB020]' : 'text-[#F2F4F8]'
                                  }`}
                                >
                                  {track.title}
                                </p>
                                <p className="text-xs text-[#9AA3B2] truncate">
                                  {track.artist} · {track.format.toUpperCase()} ·{' '}
                                  <span className="font-mono tabular-nums">
                                    {track.analysis?.bpm ? `${track.analysis.bpm} BPM` : '— BPM'}
                                  </span>{' '}
                                  ·{' '}
                                  <span className="font-mono tabular-nums">
                                    {formatDuration(track.durationMs)}
                                  </span>
                                  {nextTrack?.id === track.id ? ' · Sıradaki' : ''}
                                </p>
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleLike(track.id)}
                              className="min-h-[48px] min-w-[44px] flex items-center justify-center rounded-xl text-[#9AA3B2] hover:bg-[#222936]"
                              aria-label={track.liked ? 'Beğenmekten vazgeç' : 'Beğen'}
                            >
                              <Heart
                                className={`w-5 h-5 ${
                                  track.liked ? 'text-[#FFB020] fill-[#FFB020]' : ''
                                }`}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => setTrackMenuId(track.id)}
                              className="min-h-[48px] min-w-[44px] flex items-center justify-center rounded-xl text-[#9AA3B2] hover:text-[#F2F4F8] hover:bg-[#222936]"
                              aria-label="Parça seçenekleri"
                            >
                              <MoreVertical className="w-5 h-5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              {/* TAB 2: LİSTELER */}
              {playerTab === 'playlists' && (
                <section className="space-y-5">
                  <div>
                    <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F2F4F8] tracking-tight">
                      Çalma Listeleri
                    </h1>
                    <p className="text-sm text-[#9AA3B2] mt-0.5">
                      Oluştur, yeniden adlandır, sırala ve çal (Android’de Room veritabanında saklanır)
                    </p>
                  </div>

                  {/* Create Playlist */}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newPlaylistName}
                      onChange={(e) => setNewPlaylistName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') createPlaylist();
                      }}
                      placeholder="Yeni liste adı..."
                      className="flex-1 min-h-[48px] rounded-xl bg-[#1A1F29] border border-[#2A3242] px-4 text-sm text-[#F2F4F8] placeholder:text-[#9AA3B2] focus:outline-none focus:border-[#FFB020]"
                    />
                    <button
                      type="button"
                      onClick={createPlaylist}
                      className="min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-[#FFB020] px-5 text-sm font-semibold text-[#0E1116] hover:bg-[#FFC14D] whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                      Oluştur
                    </button>
                  </div>

                  {/* System Automatic Liked List */}
                  <div className="rounded-2xl border border-[#2A3242] bg-[#1A1F29] p-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-12 h-12 rounded-xl bg-[#FFB020]/15 flex items-center justify-center shrink-0">
                        <Heart className="w-6 h-6 text-[#FFB020] fill-[#FFB020]" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-display text-base font-bold text-[#F2F4F8] truncate">
                          Beğenilenler
                        </p>
                        <p className="text-xs text-[#9AA3B2] tabular-nums">
                          Otomatik liste · {likedTracks.length} şarkı
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={likedTracks.length === 0}
                      onClick={() =>
                        playTrack(
                          likedTracks[0].id,
                          likedTracks.map((t) => t.id)
                        )
                      }
                      className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-xl bg-[#FFB020] text-[#0E1116] disabled:opacity-40"
                      aria-label="Beğenilenleri çal"
                    >
                      <Play className="w-5 h-5 fill-current" />
                    </button>
                  </div>

                  {/* Custom Playlists */}
                  <div className="divide-y divide-[#2A3242] rounded-2xl border border-[#2A3242] bg-[#1A1F29]">
                    {playlists.length === 0 ? (
                      <p className="p-6 text-center text-sm text-[#9AA3B2]">
                        Henüz özel çalma listesi oluşturulmadı.
                      </p>
                    ) : (
                      playlists.map((pl, idx) => {
                        const validIds = pl.trackIds.filter((id) =>
                          tracks.some((t) => t.id === id)
                        );
                        const isRenaming = renamingPlaylistId === pl.id;
                        return (
                          <div key={pl.id} className="p-4 flex items-center justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              {isRenaming ? (
                                <div className="flex gap-2">
                                  <input
                                    type="text"
                                    value={renameText}
                                    onChange={(e) => setRenameText(e.target.value)}
                                    className="flex-1 min-h-[44px] rounded-lg bg-[#0E1116] border border-[#FFB020] px-3 text-sm text-[#F2F4F8]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (renameText.trim()) {
                                        setPlaylists((prev) =>
                                          prev.map((p) =>
                                            p.id === pl.id ? { ...p, name: renameText.trim() } : p
                                          )
                                        );
                                      }
                                      setRenamingPlaylistId(null);
                                    }}
                                    className="min-h-[44px] px-3 rounded-lg bg-[#FFB020] text-[#0E1116] text-xs font-semibold"
                                  >
                                    Kaydet
                                  </button>
                                </div>
                              ) : (
                                <>
                                  <p className="text-sm font-semibold text-[#F2F4F8] truncate">
                                    {pl.name}
                                  </p>
                                  <p className="text-xs text-[#9AA3B2] tabular-nums">
                                    {validIds.length} şarkı
                                  </p>
                                </>
                              )}
                            </div>

                            {!isRenaming && (
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={validIds.length === 0}
                                  onClick={() => playTrack(validIds[0], validIds)}
                                  className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-[#FFB020] hover:bg-[#222936] disabled:opacity-35"
                                  aria-label="Listeyi çal"
                                >
                                  <Play className="w-5 h-5 fill-current" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => movePlaylistOrder(pl.id, -1)}
                                  className="min-h-[48px] min-w-[44px] flex items-center justify-center rounded-xl text-[#9AA3B2] hover:text-[#F2F4F8] disabled:opacity-30"
                                  aria-label="Yukarı taşı"
                                >
                                  <ArrowUp className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === playlists.length - 1}
                                  onClick={() => movePlaylistOrder(pl.id, 1)}
                                  className="min-h-[48px] min-w-[44px] flex items-center justify-center rounded-xl text-[#9AA3B2] hover:text-[#F2F4F8] disabled:opacity-30"
                                  aria-label="Aşağı taşı"
                                >
                                  <ArrowDown className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRenamingPlaylistId(pl.id);
                                    setRenameText(pl.name);
                                  }}
                                  className="min-h-[48px] min-w-[44px] flex items-center justify-center rounded-xl text-[#9AA3B2] hover:text-[#4CC9F0]"
                                  aria-label="Yeniden adlandır"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPlaylists((prev) => prev.filter((p) => p.id !== pl.id))
                                  }
                                  className="min-h-[48px] min-w-[44px] flex items-center justify-center rounded-xl text-[#9AA3B2] hover:text-red-400"
                                  aria-label="Listeyi sil"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </section>
              )}

              {/* TAB 3: DOSYALAR */}
              {playerTab === 'files' && (
                <section className="space-y-4">
                  <div>
                    <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F2F4F8] tracking-tight">
                      Dosya Tarayıcısı
                    </h1>
                    <p className="text-sm text-[#9AA3B2]">
                      Yalnızca mp3/wav içeren ve gizlenmeyen klasörler · MediaStore &amp; SAF uyumlu
                    </p>
                  </div>

                  {/* Folder Chips (interactive filters) */}
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    <button
                      type="button"
                      onClick={() => setActiveBrowserFolder(null)}
                      className={`min-h-[44px] px-4 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                        activeBrowserFolder === null
                          ? 'border-[#FFB020] bg-[#FFB020]/15 text-[#FFB020]'
                          : 'border-[#2A3242] bg-[#1A1F29] text-[#9AA3B2]'
                      }`}
                    >
                      Tümü
                    </button>
                    {visibleFolders.map((folder) => {
                      const active = activeBrowserFolder === folder;
                      const label = folder.split('/').filter(Boolean).pop() || folder;
                      return (
                        <button
                          key={folder}
                          type="button"
                          onClick={() => setActiveBrowserFolder(folder)}
                          className={`min-h-[44px] inline-flex items-center gap-1.5 px-4 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                            active
                              ? 'border-[#4CC9F0] bg-[#4CC9F0]/15 text-[#4CC9F0]'
                              : 'border-[#2A3242] bg-[#1A1F29] text-[#9AA3B2]'
                          }`}
                        >
                          <Folder className="w-3.5 h-3.5" />
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Search */}
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#9AA3B2] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={fileSearch}
                      onChange={(e) => setFileSearch(e.target.value)}
                      placeholder="Şarkı, sanatçı, dosya adı veya klasör ara..."
                      className="w-full min-h-[48px] rounded-xl bg-[#1A1F29] border border-[#2A3242] pl-11 pr-4 text-sm text-[#F2F4F8] placeholder:text-[#9AA3B2] focus:outline-none focus:border-[#FFB020]"
                    />
                  </div>

                  {/* Multi-select bulk toolbar */}
                  {selectedFileIds.length > 0 && (
                    <div className="rounded-xl border border-[#FFB020]/40 bg-[#1A1F29] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[#FFB020] tabular-nums">
                        {selectedFileIds.length} dosya seçildi
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setAddToPlaylistTrackIds(selectedFileIds)}
                          className="min-h-[40px] px-3 rounded-lg bg-[#0E1116] border border-[#2A3242] text-xs text-[#4CC9F0]"
                        >
                          Listeye Ekle
                        </button>
                        <button
                          type="button"
                          onClick={() => setMoveModalIds(selectedFileIds)}
                          className="min-h-[40px] px-3 rounded-lg bg-[#0E1116] border border-[#2A3242] text-xs text-[#F2F4F8]"
                        >
                          Taşı
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmIds(selectedFileIds)}
                          className="min-h-[40px] px-3 rounded-lg bg-red-500/15 border border-red-500/40 text-xs text-red-300"
                        >
                          Sil
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedFileIds([])}
                          className="min-h-[40px] px-3 rounded-lg text-xs text-[#9AA3B2]"
                        >
                          Vazgeç
                        </button>
                      </div>
                    </div>
                  )}

                  {/* File Rows */}
                  <div className="divide-y divide-[#2A3242] rounded-2xl border border-[#2A3242] bg-[#1A1F29]">
                    {filteredBrowserTracks.length === 0 ? (
                      <p className="p-6 text-center text-sm text-[#9AA3B2]">
                        Eşleşen ses dosyası bulunamadı.
                      </p>
                    ) : (
                      filteredBrowserTracks.map((track) => {
                        const checked = selectedFileIds.includes(track.id);
                        return (
                          <div key={track.id} className="flex items-center gap-2 px-3 py-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedFileIds((prev) =>
                                  checked ? prev.filter((id) => id !== track.id) : [...prev, track.id]
                                )
                              }
                              className="min-h-[48px] min-w-[44px] flex items-center justify-center rounded-xl text-[#9AA3B2]"
                              aria-label="Seç"
                            >
                              {checked ? (
                                <CheckSquare className="w-5 h-5 text-[#FFB020]" />
                              ) : (
                                <Square className="w-5 h-5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                playTrack(
                                  track.id,
                                  filteredBrowserTracks.map((t) => t.id)
                                )
                              }
                              className="min-w-0 flex-1 text-left min-h-[48px] flex flex-col justify-center"
                            >
                              <span className="text-sm font-medium text-[#F2F4F8] truncate">
                                {track.fileName}
                              </span>
                              <span className="text-xs text-[#9AA3B2] truncate">
                                {track.folder} · {formatBytes(track.sizeBytes)} ·{' '}
                                <span className="font-mono tabular-nums">
                                  {formatDuration(track.durationMs)}
                                </span>
                                {nextTrack?.id === track.id ? ' · Sıradaki' : ''}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setTrackMenuId(track.id)}
                              className="min-h-[48px] min-w-[44px] flex items-center justify-center rounded-xl text-[#9AA3B2] hover:text-[#F2F4F8]"
                              aria-label="Parça seçenekleri"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setMoveModalIds([track.id])}
                              className="min-h-[48px] min-w-[44px] flex items-center justify-center rounded-xl text-[#9AA3B2] hover:text-[#4CC9F0]"
                              aria-label="Taşı"
                            >
                              <MoveRight className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmIds([track.id])}
                              className="min-h-[48px] min-w-[44px] flex items-center justify-center rounded-xl text-[#9AA3B2] hover:text-red-400"
                              aria-label="Sil"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </section>
              )}

              {/* TAB 4: YOUTUBE */}
              {playerTab === 'youtube' && (
                <YouTubePanel
                  active={workspace === 'player' && playerTab === 'youtube'}
                  authToken={authToken}
                  currentUser={currentUser}
                  youtubeApiConfigured={Boolean(bootstrap?.youtubeApiConfigured)}
                  onOpenPortal={() => setWorkspace('portal')}
                />
              )}
            </div>

            {/* Right Column: Live Dual-Deck Crossfade Analyzer */}
            <aside className="rounded-2xl border border-[#2A3242] bg-[#1A1F29] p-5 space-y-5 lg:sticky lg:top-24">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-[#F2F4F8]">
                  Çift Oynatıcı Analizi
                </h2>
                <span className="text-xs font-mono text-[#FFB020] uppercase">
                  {activeCrossfadePlan?.appliedMode === 'smart'
                    ? 'Smart'
                    : activeCrossfadePlan?.appliedMode === 'normal'
                    ? 'Normal'
                    : 'Kapalı'}
                </span>
              </div>

              {/* Deck A & B Cards */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <div className="aspect-square rounded-xl overflow-hidden bg-[#0E1116]">
                    {currentTrack ? (
                      <img
                        src={currentTrack.coverUrl}
                        alt={currentTrack.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div>
                    <p className="text-[11px] font-mono text-[#FFB020]">Deck A · Aktif</p>
                    <p className="text-xs font-semibold text-[#F2F4F8] truncate">
                      {currentTrack?.title || 'Seçilmedi'}
                    </p>
                    <p className="text-[11px] text-[#9AA3B2] font-mono tabular-nums">
                      {currentTrack?.analysis?.bpm ?? '—'} BPM
                    </p>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#0E1116] overflow-hidden">
                    <div
                      className="h-full bg-[#FFB020] transition-transform origin-left duration-75"
                      style={{ transform: `scaleX(${snapshot.isPlaying ? Math.max(0.05, snapshot.deckAGain) : 0})` }}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="aspect-square rounded-xl overflow-hidden bg-[#0E1116]">
                    {nextTrack ? (
                      <img
                        src={nextTrack.coverUrl}
                        alt={nextTrack.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div>
                    <p className="text-[11px] font-mono text-[#4CC9F0]">Deck B · Sıradaki</p>
                    <p className="text-xs font-semibold text-[#F2F4F8] truncate">
                      {nextTrack?.title || '—'}
                    </p>
                    <p className="text-[11px] text-[#9AA3B2] font-mono tabular-nums">
                      {nextTrack?.analysis?.bpm ?? '—'} BPM
                    </p>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#0E1116] overflow-hidden">
                    <div
                      className="h-full bg-[#4CC9F0] transition-transform origin-left duration-75"
                      style={{ transform: `scaleX(${snapshot.isCrossfading ? snapshot.deckBGain : 0})` }}
                    />
                  </div>
                </div>
              </div>

              {/* Large Crossfade Curve */}
              <div className="rounded-xl bg-[#0E1116] border border-[#2A3242] p-3">
                <CrossfadeCurve
                  mode={activeCrossfadePlan?.appliedMode ?? 'normal'}
                  progress={snapshot.crossfadeProgress}
                  isCrossfading={snapshot.isCrossfading}
                  height={64}
                />
              </div>

              {/* Plan Metrics */}
              {activeCrossfadePlan && (
                <div className="divide-y divide-[#2A3242] text-xs">
                  <div className="flex justify-between py-2">
                    <span className="text-[#9AA3B2]">Crossfade süresi</span>
                    <span className="font-mono tabular-nums text-[#F2F4F8]">
                      {(activeCrossfadePlan.crossfadeDurationMs / 1000).toFixed(1)} sn
                    </span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-[#9AA3B2]">Başlangıç eşleşmesi</span>
                    <span className="font-mono tabular-nums text-[#4CC9F0]">
                      {activeCrossfadePlan.playbackSpeedRatio}x hız
                    </span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-[#9AA3B2]">Sessiz giriş atlama</span>
                    <span className="font-mono tabular-nums text-[#F2F4F8]">
                      {(activeCrossfadePlan.incomingStartMs / 1000).toFixed(1)} sn
                    </span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-[#9AA3B2]">Tetikleme noktası</span>
                    <span className="font-mono tabular-nums text-[#FFB020]">
                      {formatDuration(activeCrossfadePlan.startTriggerMs)}
                    </span>
                  </div>
                </div>
              )}

              {activeCrossfadePlan?.fallbackReason && (
                <p className="text-xs text-[#FFB020] leading-snug">
                  {activeCrossfadePlan.fallbackReason}
                </p>
              )}

              {/* Queue Action */}
              <button
                type="button"
                onClick={() => setChangeNextOpen(true)}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#2A3242] bg-[#0E1116] text-sm font-medium text-[#F2F4F8] hover:border-[#4CC9F0] transition-colors"
              >
                <ListStart className="w-4 h-4 text-[#4CC9F0]" />
                Sıradaki Parçayı Değiştir
              </button>

              {/* Volume */}
              <div className="flex items-center gap-3 pt-1">
                <Volume2 className="w-4 h-4 text-[#9AA3B2] shrink-0" />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={volume}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setVolume(v);
                    dualDeckEngine.setVolume(v);
                  }}
                  className="ulc-slider flex-1"
                  aria-label="Ses düzeyi"
                />
              </div>
            </aside>
          </div>
        )}

        {workspace === 'portal' && (
          <PortalWorkspace
            authToken={authToken}
            currentUser={currentUser}
            bootstrap={bootstrap}
            flavorPreview={settings.flavor}
            onAuthChange={(tok, user) => {
              setAuthToken(tok);
              setCurrentUser(user);
            }}
            onRefreshBootstrap={refreshBootstrap}
          />
        )}

        {workspace === 'android' && <AndroidCodeWorkspace />}
        {workspace === 'ios' && <IosCodeWorkspace />}
        {workspace === 'php' && <PhpCodeWorkspace />}
      </main>

      {/* Fixed Mini Player + 4-Tab Bottom Navigation (only on Player workspace) */}
      {workspace === 'player' && (
        <div className="fixed bottom-0 left-0 right-0 z-40 bg-[#1A1F29]/95 backdrop-blur-md border-t border-[#2A3242]">
          {/* Progress Bar top edge */}
          <div
            className="h-1 w-full bg-[#0E1116] cursor-pointer"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              if (snapshot.durationMs > 0) {
                dualDeckEngine.seek(ratio * snapshot.durationMs);
              }
            }}
          >
            <div
              className="h-full bg-[#FFB020] transition-transform origin-left duration-75"
              style={{ transform: `scaleX(${progressRatio})` }}
            />
          </div>

          {/* Mini Player Row */}
          <div className="max-w-7xl mx-auto px-3 sm:px-6 h-[68px] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {currentTrack ? (
                <img
                  src={currentTrack.coverUrl}
                  alt={currentTrack.title}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-lg object-cover shrink-0 bg-[#0E1116]"
                />
              ) : (
                <div className="w-11 h-11 rounded-lg bg-[#0E1116] shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#F2F4F8] truncate">
                  {currentTrack?.title || 'Parça Seçin'}
                </p>
                <p className="text-xs text-[#9AA3B2] truncate font-mono tabular-nums">
                  {formatDuration(snapshot.positionMs)} / {formatDuration(snapshot.durationMs)}
                </p>
              </div>
            </div>

            {/* Inline Live Two-Track Crossfade Curve */}
            <div className="hidden md:block w-36 shrink-0">
              <CrossfadeCurve
                mode={activeCrossfadePlan?.appliedMode ?? 'normal'}
                progress={snapshot.crossfadeProgress}
                isCrossfading={snapshot.isCrossfading}
                height={32}
              />
            </div>

            {/* Transport Controls (≥ 48dp touch targets) */}
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={handlePrev}
                className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-[#F2F4F8] hover:bg-[#222936]"
                aria-label="Önceki"
              >
                <SkipBack className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={handleTogglePlay}
                className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl bg-[#FFB020] text-[#0E1116] hover:bg-[#FFC14D]"
                aria-label={snapshot.isPlaying ? 'Duraklat' : 'Oynat'}
              >
                {snapshot.isPlaying ? (
                  <Pause className="w-5 h-5 fill-current" />
                ) : (
                  <Play className="w-5 h-5 fill-current" />
                )}
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-[#F2F4F8] hover:bg-[#222936]"
                aria-label="Sonraki"
              >
                <SkipForward className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* 4-Tab Bottom Navigation Bar */}
          <nav className="border-t border-[#2A3242] bg-[#0E1116]">
            <div className="max-w-7xl mx-auto grid grid-cols-4">
              {[
                { id: 'folder' as const, label: 'Klasör', icon: Folder },
                { id: 'playlists' as const, label: 'Listeler', icon: ListMusic },
                { id: 'files' as const, label: 'Dosyalar', icon: FolderOpen },
                { id: 'youtube' as const, label: 'YouTube', icon: Youtube },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = playerTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPlayerTab(tab.id)}
                    className={`min-h-[56px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                      active ? 'text-[#FFB020]' : 'text-[#9AA3B2] hover:text-[#F2F4F8]'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        </div>
      )}

      {/* Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        allFolders={allFolders}
        onChange={setSettings}
        onOpenPortal={() => setWorkspace('portal')}
      />

      {/* Add to Playlist Modal */}
      {addToPlaylistTrackIds && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setAddToPlaylistTrackIds(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#2A3242] bg-[#1A1F29] p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-lg font-bold text-[#F2F4F8]">Listeye Ekle</h3>
            <div className="divide-y divide-[#2A3242]">
              {playlists.map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => addTracksToPlaylist(pl.id, addToPlaylistTrackIds)}
                  className="w-full min-h-[48px] flex items-center justify-between text-left text-sm text-[#F2F4F8] hover:text-[#FFB020]"
                >
                  <span>{pl.name}</span>
                  <span className="text-xs text-[#9AA3B2] tabular-nums">{pl.trackIds.length}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setAddToPlaylistTrackIds(null)}
              className="w-full min-h-[48px] rounded-xl border border-[#2A3242] text-sm text-[#9AA3B2]"
            >
              İptal
            </button>
          </div>
        </div>
      )}

      {/* Move Files Modal */}
      {moveModalIds && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setMoveModalIds(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#2A3242] bg-[#1A1F29] p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-lg font-bold text-[#F2F4F8]">
              {moveModalIds.length} Dosyayı Taşı
            </h3>
            <select
              value={moveTargetFolder}
              onChange={(e) => setMoveTargetFolder(e.target.value)}
              className="w-full min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-sm text-[#F2F4F8]"
            >
              {allFolders.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMoveModalIds(null)}
                className="flex-1 min-h-[48px] rounded-xl border border-[#2A3242] text-sm text-[#9AA3B2]"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={confirmMoveTracks}
                className="flex-1 min-h-[48px] rounded-xl bg-[#FFB020] text-[#0E1116] text-sm font-semibold"
              >
                Taşı
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmIds && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setDeleteConfirmIds(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#2A3242] bg-[#1A1F29] p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-lg font-bold text-[#F2F4F8]">Silme Onayı</h3>
            <p className="text-sm text-[#9AA3B2]">
              Seçili {deleteConfirmIds.length} dosya listeden kaldırılacak. Devam etmek istiyor
              musunuz?
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmIds(null)}
                className="flex-1 min-h-[48px] rounded-xl border border-[#2A3242] text-sm text-[#9AA3B2]"
              >
                İptal
              </button>
              <button
                type="button"
                onClick={confirmDeleteTracks}
                className="flex-1 min-h-[48px] rounded-xl bg-red-500 text-white text-sm font-semibold"
              >
                Onayla ve Sil
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Track Action Sheet (Hemen Çal / Sıradaki Yap / Sıraya Ekle / Listeye Ekle) */}
      {trackMenuId && (() => {
        const track = tracks.find((t) => t.id === trackMenuId);
        if (!track) return null;
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
            onClick={() => setTrackMenuId(null)}
          >
            <div
              className="w-full max-w-sm rounded-2xl border border-[#2A3242] bg-[#1A1F29] p-5 space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 pb-3 border-b border-[#2A3242]">
                <img
                  src={track.coverUrl}
                  alt={track.title}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-lg object-cover shrink-0 bg-[#0E1116]"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#F2F4F8] truncate">{track.title}</p>
                  <p className="text-xs text-[#9AA3B2] truncate">{track.artist}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  playTrack(track.id);
                  setTrackMenuId(null);
                }}
                className="w-full min-h-[48px] flex items-center gap-3 rounded-xl px-3 text-sm font-medium text-[#F2F4F8] hover:bg-[#222936]"
              >
                <Play className="w-4 h-4 text-[#FFB020] fill-[#FFB020]" />
                Hemen Çal
              </button>
              <button
                type="button"
                onClick={() => setUpNext(track.id)}
                className="w-full min-h-[48px] flex items-center gap-3 rounded-xl px-3 text-sm font-medium text-[#F2F4F8] hover:bg-[#222936]"
              >
                <ListStart className="w-4 h-4 text-[#4CC9F0]" />
                Sıradaki Yap
              </button>
              <button
                type="button"
                onClick={() => appendToQueue(track.id)}
                className="w-full min-h-[48px] flex items-center gap-3 rounded-xl px-3 text-sm font-medium text-[#F2F4F8] hover:bg-[#222936]"
              >
                <ListEnd className="w-4 h-4 text-[#9AA3B2]" />
                Sıraya Ekle
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddToPlaylistTrackIds([track.id]);
                  setTrackMenuId(null);
                }}
                className="w-full min-h-[48px] flex items-center gap-3 rounded-xl px-3 text-sm font-medium text-[#F2F4F8] hover:bg-[#222936]"
              >
                <ListPlus className="w-4 h-4 text-[#9AA3B2]" />
                Listeye Ekle
              </button>

              <button
                type="button"
                onClick={() => setTrackMenuId(null)}
                className="w-full min-h-[48px] rounded-xl border border-[#2A3242] text-sm text-[#9AA3B2] mt-1"
              >
                Kapat
              </button>
            </div>
          </div>
        );
      })()}

      {/* Change Next Track Picker */}
      {changeNextOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setChangeNextOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#2A3242] bg-[#1A1F29] p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="font-display text-lg font-bold text-[#F2F4F8]">
                Sıradaki Parçayı Seç
              </h3>
              <p className="text-xs text-[#9AA3B2] mt-0.5">
                Seçtiğiniz parça crossfade geçişiyle bir sonraki olarak çalınır.
              </p>
            </div>
            <div className="divide-y divide-[#2A3242] max-h-80 overflow-y-auto">
              {tracks
                .filter((t) => t.id !== currentTrackId)
                .map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setUpNext(t.id)}
                    className="w-full min-h-[56px] flex items-center gap-3 py-2 text-left hover:text-[#4CC9F0]"
                  >
                    <img
                      src={t.coverUrl}
                      alt={t.title}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-lg object-cover shrink-0 bg-[#0E1116]"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#F2F4F8] truncate">{t.title}</p>
                      <p className="text-xs text-[#9AA3B2] truncate font-mono tabular-nums">
                        {t.analysis?.bpm ? `${t.analysis.bpm} BPM` : '— BPM'} ·{' '}
                        {formatDuration(t.durationMs)}
                        {nextTrack?.id === t.id ? ' · Şu an sıradaki' : ''}
                      </p>
                    </div>
                  </button>
                ))}
            </div>
            <button
              type="button"
              onClick={() => setChangeNextOpen(false)}
              className="w-full min-h-[48px] rounded-xl border border-[#2A3242] text-sm text-[#9AA3B2]"
            >
              İptal
            </button>
          </div>
        </div>
      )}

      {/* Quiet Toast Feedback */}
      {toast && (
        <div className="fixed top-20 right-4 z-50 rounded-xl border border-[#2A3242] bg-[#1A1F29] px-4 py-3 text-sm text-[#F2F4F8] shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
