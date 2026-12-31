import { FormEvent, useEffect, useState } from 'react';
import { BookmarkPlus, ExternalLink, Play, Search, ShieldAlert, Trash2 } from 'lucide-react';
import { PortalUser, YouTubeReferenceItem, YouTubeSearchItem } from '../types/ulc';
import { extractClientYouTubeId } from '../utils/format';

interface YouTubePanelProps {
  active: boolean;
  authToken: string | null;
  currentUser: PortalUser | null;
  youtubeApiConfigured: boolean;
  onOpenPortal: () => void;
}

export function YouTubePanel({
  active,
  authToken,
  currentUser,
  youtubeApiConfigured,
  onOpenPortal,
}: YouTubePanelProps) {
  const [query, setQuery] = useState('');
  const [directInput, setDirectInput] = useState('');
  const [directTitle, setDirectTitle] = useState('');
  const [directChannel, setDirectChannel] = useState('');
  const [results, setResults] = useState<YouTubeSearchItem[]>([]);
  const [references, setReferences] = useState<YouTubeReferenceItem[]>([]);
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);
  const [selectedTitle, setSelectedTitle] = useState('');
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Enforce no background YouTube playback when tab is inactive or page hidden
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        setSelectedVideoId(null);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  useEffect(() => {
    if (!active) {
      setSelectedVideoId(null);
    }
  }, [active]);

  const loadReferences = async () => {
    if (!authToken) {
      setReferences([]);
      return;
    }
    try {
      const res = await fetch('/api/youtube/references', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { items: YouTubeReferenceItem[] };
        setReferences(data.items);
      }
    } catch {
      // ignore transient error
    }
  };

  useEffect(() => {
    void loadReferences();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authToken]);

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!query.trim()) return;
    setSearching(true);
    try {
      const res = await fetch(`/api/youtube/search?q=${encodeURIComponent(query.trim())}`);
      const data = (await res.json()) as {
        configured: boolean;
        message?: string;
        error?: string;
        items: YouTubeSearchItem[];
      };
      if (data.error) {
        setError(data.error);
      } else if (!data.configured) {
        setMessage(data.message || 'YouTube Data API v3 anahtarı yapılandırılmamış.');
      }
      setResults(data.items || []);
    } catch {
      setError('Arama sırasında bağlantı hatası oluştu.');
    } finally {
      setSearching(false);
    }
  };

  const openOfficialVideo = async (videoId: string, title: string) => {
    setError(null);
    setMessage(null);
    try {
      const check = await fetch(`/api/youtube/block-status/${encodeURIComponent(videoId)}`);
      const status = (await check.json()) as { blocked: boolean; reason: string };
      if (status.blocked) {
        setSelectedVideoId(null);
        setError(`Bu video telif politikası nedeniyle engellenmiş: ${status.reason}`);
        return;
      }
    } catch {
      // proceed cautiously
    }
    setSelectedVideoId(videoId);
    setSelectedTitle(title);
  };

  const handleDirectOpen = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const id = extractClientYouTubeId(directInput);
    if (!id) {
      setError('Geçerli bir YouTube bağlantısı veya 11 karakterli video kimliği girin.');
      return;
    }
    await openOfficialVideo(id, directTitle.trim() || `YouTube Video (${id})`);
  };

  const saveReference = async (videoId: string, title: string, channelName: string) => {
    setError(null);
    setMessage(null);
    if (!authToken) {
      setError('YouTube listesine kaydetmek için Web Portal üzerinden oturum açın.');
      return;
    }
    const res = await fetch('/api/youtube/references', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        sourceUrl: `https://www.youtube.com/watch?v=${videoId}`,
        title,
        channelName: channelName || 'YouTube Kanalı',
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error || 'Kayıt eklenemedi.');
      return;
    }
    setMessage('Video yalnızca kaynak bağlantısı olarak YouTube listenize eklendi.');
    await loadReferences();
  };

  const deleteReference = async (id: string) => {
    if (!authToken) return;
    await fetch(`/api/youtube/references/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    await loadReferences();
  };

  return (
    <div className="space-y-6">
      {/* Compliance Notice */}
      <div className="rounded-2xl border border-[#2A3242] bg-[#1A1F29] p-4 space-y-1.5">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#F2F4F8]">
          <ShieldAlert className="w-4 h-4 text-[#FFB020] shrink-0" />
          Resmi YouTube IFrame Modu
        </div>
        <p className="text-xs text-[#9AA3B2] leading-relaxed">
          Oynatma yalnızca resmi YouTube IFrame oynatıcısı ile ekran açıkken yapılır. İndirme,
          MP3 veya özel <span className="font-mono text-[#F2F4F8]">.ulp</span> ses dosyasına dönüştürme,
          ses ayırma ve arka planda YouTube oynatma telif ve platform kuralları gereği kapalıdır.
          Liste yalnızca kaynak bağlantısı ve telif denetim kaydı saklar.
        </p>
        {!currentUser && (
          <button
            type="button"
            onClick={onOpenPortal}
            className="mt-2 min-h-[40px] inline-flex items-center gap-2 text-xs font-semibold text-[#4CC9F0] hover:underline"
          >
            Liste senkronizasyonu için Web Portal’da oturum açın
          </button>
        )}
      </div>

      {/* Official IFrame Player */}
      {selectedVideoId && active && (
        <div className="rounded-2xl overflow-hidden border border-[#2A3242] bg-[#0E1116]">
          <div className="aspect-video w-full bg-black">
            <iframe
              key={selectedVideoId}
              src={`https://www.youtube-nocookie.com/embed/${selectedVideoId}?rel=0&playsinline=1&origin=${encodeURIComponent(window.location.origin)}`}
              title={selectedTitle || 'YouTube Oynatıcı'}
              className="w-full h-full border-0"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>
          <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#1A1F29]">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#F2F4F8] truncate">{selectedTitle}</p>
              <p className="text-xs text-[#9AA3B2] font-mono truncate">{selectedVideoId}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedVideoId(null)}
              className="min-h-[48px] px-4 rounded-xl border border-[#2A3242] text-xs font-medium text-[#9AA3B2] hover:text-[#F2F4F8] whitespace-nowrap shrink-0"
            >
              Oynatıcıyı Kapat
            </button>
          </div>
        </div>
      )}

      {/* Search Form */}
      <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#9AA3B2] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="YouTube Data API v3 ile video ara..."
            className="w-full min-h-[48px] rounded-xl bg-[#1A1F29] border border-[#2A3242] pl-11 pr-4 text-sm text-[#F2F4F8] placeholder:text-[#9AA3B2] focus:outline-none focus:border-[#4CC9F0]"
          />
        </div>
        <button
          type="submit"
          disabled={searching}
          className="min-h-[48px] px-6 rounded-xl bg-[#4CC9F0] text-[#0E1116] text-sm font-semibold hover:bg-[#6AD3F4] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          {searching ? 'Aranıyor...' : 'Ara'}
        </button>
      </form>

      {!youtubeApiConfigured && (
        <p className="text-xs text-[#9AA3B2]">
          Sunucuda <span className="font-mono text-[#F2F4F8]">YOUTUBE_DATA_API_KEY</span> henüz
          tanımlanmadığı için aşağıdan doğrudan resmi YouTube bağlantısı veya video kimliği yapıştırarak
          IFrame oynatıcıda açabilirsiniz.
        </p>
      )}

      {/* Direct URL / ID Open & Bookmark */}
      <form
        onSubmit={handleDirectOpen}
        className="rounded-2xl border border-[#2A3242] bg-[#1A1F29] p-4 space-y-3"
      >
        <h3 className="text-sm font-semibold text-[#F2F4F8]">Bağlantı ile Resmi Oynatıcıda Aç</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <input
            type="text"
            value={directInput}
            onChange={(e) => setDirectInput(e.target.value)}
            placeholder="https://youtube.com/watch?v=... veya ID"
            className="min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-sm text-[#F2F4F8] placeholder:text-[#9AA3B2] focus:outline-none focus:border-[#FFB020]"
          />
          <input
            type="text"
            value={directTitle}
            onChange={(e) => setDirectTitle(e.target.value)}
            placeholder="Başlık (isteğe bağlı)"
            className="min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-sm text-[#F2F4F8] placeholder:text-[#9AA3B2] focus:outline-none focus:border-[#FFB020]"
          />
          <input
            type="text"
            value={directChannel}
            onChange={(e) => setDirectChannel(e.target.value)}
            placeholder="Kanal / Sanatçı (isteğe bağlı)"
            className="min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-sm text-[#F2F4F8] placeholder:text-[#9AA3B2] focus:outline-none focus:border-[#FFB020]"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            className="min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-[#FFB020] px-5 text-sm font-semibold text-[#0E1116] hover:bg-[#FFC14D] transition-colors"
          >
            <Play className="w-4 h-4 fill-current" />
            IFrame ile Oynat
          </button>
          <button
            type="button"
            onClick={() => {
              const id = extractClientYouTubeId(directInput);
              if (!id) {
                setError('Geçerli bir YouTube bağlantısı veya video kimliği girin.');
                return;
              }
              void saveReference(
                id,
                directTitle.trim() || `YouTube Video (${id})`,
                directChannel.trim() || 'YouTube Kanalı'
              );
            }}
            className="min-h-[48px] inline-flex items-center gap-2 rounded-xl border border-[#2A3242] bg-[#0E1116] px-5 text-sm font-medium text-[#F2F4F8] hover:border-[#4CC9F0] transition-colors"
          >
            <BookmarkPlus className="w-4 h-4 text-[#4CC9F0]" />
            Kaynak Listesine Ekle
          </button>
        </div>
      </form>

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-xl border border-[#4CC9F0]/40 bg-[#4CC9F0]/10 px-4 py-3 text-sm text-[#F2F4F8]">
          {message}
        </div>
      )}

      {/* Search Results */}
      {results.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-[#F2F4F8]">Arama Sonuçları</h3>
          <div className="divide-y divide-[#2A3242] rounded-2xl border border-[#2A3242] bg-[#1A1F29]">
            {results.map((item) => (
              <div key={item.videoId} className="flex items-center gap-3 p-3">
                {item.thumbnail ? (
                  <img
                    src={item.thumbnail}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-20 h-12 rounded-lg object-cover shrink-0 bg-[#0E1116]"
                  />
                ) : (
                  <div className="w-20 h-12 rounded-lg bg-[#0E1116] shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[#F2F4F8] truncate">{item.title}</p>
                  <p className="text-xs text-[#9AA3B2] truncate">
                    {item.channelName}
                    {item.blocked ? ' · Telif nedeniyle engelli' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={item.blocked}
                    onClick={() => void openOfficialVideo(item.videoId, item.title)}
                    className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-[#FFB020] hover:bg-[#222936] disabled:opacity-40"
                    aria-label="Oynat"
                  >
                    <Play className="w-5 h-5 fill-current" />
                  </button>
                  <button
                    type="button"
                    disabled={item.blocked}
                    onClick={() => void saveReference(item.videoId, item.title, item.channelName)}
                    className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-[#4CC9F0] hover:bg-[#222936] disabled:opacity-40"
                    aria-label="Listeye ekle"
                  >
                    <BookmarkPlus className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Saved Reference History */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#F2F4F8]">Uygulama İçi YouTube Listesi</h3>
          <span className="text-xs text-[#9AA3B2] tabular-nums">{references.length} kayıt</span>
        </div>
        {!currentUser ? (
          <div className="rounded-2xl border border-[#2A3242] bg-[#1A1F29] p-6 text-center space-y-3">
            <p className="text-sm text-[#9AA3B2]">
              Kaydedilmiş YouTube kaynak geçmişini görmek ve yönetmek için Web Portal üzerinden oturum açın.
            </p>
            <button
              type="button"
              onClick={onOpenPortal}
              className="min-h-[48px] px-5 rounded-xl bg-[#FFB020] text-[#0E1116] text-sm font-semibold hover:bg-[#FFC14D] transition-colors"
            >
              Oturum Aç / Kayıt Ol
            </button>
          </div>
        ) : references.length === 0 ? (
          <div className="rounded-2xl border border-[#2A3242] bg-[#1A1F29] p-6 text-center text-sm text-[#9AA3B2]">
            Henüz kayıtlı YouTube bağlantısı yok. Yukarıdan resmi bir video bağlantısı ekleyebilirsiniz.
          </div>
        ) : (
          <div className="divide-y divide-[#2A3242] rounded-2xl border border-[#2A3242] bg-[#1A1F29]">
            {references.map((ref) => (
              <div key={ref.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[#F2F4F8] truncate">{ref.title}</p>
                  <p className="text-xs text-[#9AA3B2] truncate">
                    {ref.channelName}
                    {ref.blocked ? ` · Engellendi: ${ref.blockReason}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={ref.blocked}
                    onClick={() => void openOfficialVideo(ref.videoId, ref.title)}
                    className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-[#FFB020] hover:bg-[#222936] disabled:opacity-35"
                    aria-label="IFrame ile oynat"
                  >
                    <Play className="w-5 h-5 fill-current" />
                  </button>
                  <a
                    href={ref.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-[#9AA3B2] hover:text-[#4CC9F0] hover:bg-[#222936]"
                    aria-label="YouTube'da aç"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => void deleteReference(ref.id)}
                    className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-[#9AA3B2] hover:text-red-400 hover:bg-[#222936]"
                    aria-label="Listeden kaldır"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
