import { useState } from 'react';
import { Eye, EyeOff, Folder, Info, ShieldCheck, X } from 'lucide-react';
import { PlayerSettings, TransitionMode } from '../types/ulc';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: PlayerSettings;
  allFolders: string[];
  onChange: (next: PlayerSettings) => void;
  onOpenPortal: () => void;
}

export function SettingsModal({
  open,
  onClose,
  settings,
  allFolders,
  onChange,
  onOpenPortal,
}: SettingsModalProps) {
  const [showPrivacy, setShowPrivacy] = useState(false);

  if (!open) return null;

  const toggleHiddenFolder = (folder: string) => {
    const exists = settings.hiddenFolders.includes(folder);
    const nextHidden = exists
      ? settings.hiddenFolders.filter((f) => f !== folder)
      : [...settings.hiddenFolders, folder];
    onChange({ ...settings, hiddenFolders: nextHidden });
  };

  const modeLabels: Array<{ id: TransitionMode; label: string; desc: string }> = [
    { id: 'off', label: 'Kapalı', desc: 'Şarkılar doğrudan kesintisiz değişir.' },
    { id: 'normal', label: 'Normal', desc: 'Belirtilen süre boyunca eşit güç crossfade.' },
    { id: 'smart', label: 'Smart', desc: 'BPM, fade-out ve sessizlik analizli akıllı geçiş.' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Ayarlar"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#1A1F29] border border-[#2A3242] p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 pb-5 border-b border-[#2A3242]">
          <div>
            <h2 className="font-display text-xl font-bold text-[#F2F4F8]">Ayarlar</h2>
            <p className="text-sm text-[#9AA3B2]">Klasörler, geçiş motoru ve uygulama tercihleri</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-[#9AA3B2] hover:text-[#F2F4F8] hover:bg-[#222936] transition-colors"
            aria-label="Ayarları kapat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-7 pt-6">
          {/* Default Folder */}
          <section className="space-y-2.5">
            <label className="flex items-center gap-2 text-sm font-semibold text-[#F2F4F8]">
              <Folder className="w-4 h-4 text-[#FFB020]" />
              Varsayılan Müzik Klasörü
            </label>
            <select
              value={settings.defaultFolder}
              onChange={(e) => onChange({ ...settings, defaultFolder: e.target.value })}
              className="w-full min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-sm text-[#F2F4F8] focus:outline-none focus:border-[#FFB020]"
            >
              {allFolders.map((folder) => (
                <option key={folder} value={folder}>
                  {folder}
                </option>
              ))}
            </select>
            <p className="text-xs text-[#9AA3B2]">
              Klasör sekmesi yalnızca burada seçilen klasördeki .mp3 ve .wav dosyalarını listeler.
            </p>
          </section>

          {/* Hidden Folders */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-semibold text-[#F2F4F8]">Gizlenecek Klasörler</h3>
            <div className="divide-y divide-[#2A3242] rounded-xl border border-[#2A3242] bg-[#0E1116]">
              {allFolders.map((folder) => {
                const hidden = settings.hiddenFolders.includes(folder);
                return (
                  <button
                    key={folder}
                    type="button"
                    onClick={() => toggleHiddenFolder(folder)}
                    className="w-full min-h-[48px] flex items-center justify-between px-4 text-left hover:bg-[#1A1F29]/60 transition-colors"
                  >
                    <span className="text-sm text-[#F2F4F8] truncate pr-3">{folder}</span>
                    <span className="flex items-center gap-2 text-xs text-[#9AA3B2] whitespace-nowrap shrink-0">
                      {hidden ? (
                        <>
                          <EyeOff className="w-4 h-4 text-[#FFB020]" /> Gizli
                        </>
                      ) : (
                        <>
                          <Eye className="w-4 h-4 text-[#4CC9F0]" /> Görünür
                        </>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Transition Mode */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-[#F2F4F8]">Geçiş Modu</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {modeLabels.map((m) => {
                const active = settings.transitionMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChange({ ...settings, transitionMode: m.id })}
                    className={`min-h-[48px] rounded-xl border px-4 py-3 text-left transition-colors ${
                      active
                        ? 'border-[#FFB020] bg-[#FFB020]/10 text-[#F2F4F8]'
                        : 'border-[#2A3242] bg-[#0E1116] text-[#9AA3B2] hover:text-[#F2F4F8]'
                    }`}
                  >
                    <div className="text-sm font-semibold">{m.label}</div>
                    <div className="text-xs text-[#9AA3B2] mt-0.5 leading-snug">{m.desc}</div>
                  </button>
                );
              })}
            </div>

            {settings.transitionMode !== 'off' && (
              <div className="pt-2 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#9AA3B2]">Crossfade Süresi</span>
                  <span className="font-mono tabular-nums font-medium text-[#FFB020]">
                    {settings.crossfadeDurationSec} sn
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={12}
                  step={1}
                  value={settings.crossfadeDurationSec}
                  onChange={(e) =>
                    onChange({ ...settings, crossfadeDurationSec: Number(e.target.value) })
                  }
                  className="ulc-slider w-full"
                  aria-label="Crossfade süresi saniye"
                />
                <div className="flex justify-between text-xs text-[#9AA3B2] font-mono tabular-nums">
                  <span>1 sn</span>
                  <span>6 sn</span>
                  <span>12 sn</span>
                </div>
              </div>
            )}

            {settings.transitionMode === 'smart' && (
              <div className="space-y-1 rounded-xl border border-[#2A3242] bg-[#0E1116] divide-y divide-[#2A3242]">
                {[
                  {
                    key: 'matchBpmPriority' as const,
                    title: 'BPM eşleştirme (öncelikli)',
                    desc: 'Yakın tempolu şarkıları hız uyumu ile bağlar.',
                  },
                  {
                    key: 'avoidTrackFadeOut' as const,
                    title: 'Fade-out başlamadan geçiş',
                    desc: 'Şarkının kendi kısılma bölgesinden önce yeni parçayı başlatır.',
                  },
                  {
                    key: 'skipSilenceEdges' as const,
                    title: 'Sessiz baş ve son kısımları atla',
                    desc: 'Başlangıç ve bitiş boşluklarını keser.',
                  },
                ].map((opt) => {
                  const enabled = settings.smartOptions[opt.key];
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() =>
                        onChange({
                          ...settings,
                          smartOptions: { ...settings.smartOptions, [opt.key]: !enabled },
                        })
                      }
                      className="w-full min-h-[52px] flex items-center justify-between gap-4 px-4 py-3 text-left hover:bg-[#1A1F29]/50 transition-colors"
                    >
                      <div>
                        <div className="text-sm text-[#F2F4F8]">{opt.title}</div>
                        <div className="text-xs text-[#9AA3B2]">{opt.desc}</div>
                      </div>
                      <span
                        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors ${
                          enabled ? 'bg-[#FFB020]' : 'bg-[#2A3242]'
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 transform rounded-full bg-[#0E1116] transition-transform mt-0.5 ${
                            enabled ? 'translate-x-5.5' : 'translate-x-0.5'
                          }`}
                        />
                      </span>
                    </button>
                  );
                })}
                <p className="px-4 py-2.5 text-xs text-[#9AA3B2]">
                  Smart analiz verisi yetersizse otomatik olarak Normal crossfade moduna dönülür.
                </p>
              </div>
            )}
          </section>

          {/* Background Playback & Flavor Preview */}
          <section className="space-y-3 pt-1">
            <button
              type="button"
              onClick={() =>
                onChange({ ...settings, backgroundPlayback: !settings.backgroundPlayback })
              }
              className="w-full min-h-[52px] flex items-center justify-between gap-4 rounded-xl border border-[#2A3242] bg-[#0E1116] px-4 py-3 text-left"
            >
              <div>
                <div className="text-sm font-medium text-[#F2F4F8]">Arka Planda Çalma</div>
                <div className="text-xs text-[#9AA3B2]">
                  Yerel mp3/wav dosyaları ekran kapalıyken MediaSessionService ile devam eder.
                </div>
              </div>
              <span
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors ${
                  settings.backgroundPlayback ? 'bg-[#4CC9F0]' : 'bg-[#2A3242]'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-[#0E1116] transition-transform mt-0.5 ${
                    settings.backgroundPlayback ? 'translate-x-5.5' : 'translate-x-0.5'
                  }`}
                />
              </span>
            </button>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2A3242] bg-[#0E1116] px-4 py-3">
              <div>
                <div className="text-sm font-medium text-[#F2F4F8]">Sürüm Önizlemesi</div>
                <div className="text-xs text-[#9AA3B2]">
                  Free ilk açılışta tek seferlik AdMob test reklamı içerir; Pro reklam SDK’sızdır.
                </div>
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-[#1A1F29] p-1">
                <button
                  type="button"
                  onClick={() => onChange({ ...settings, flavor: 'free' })}
                  className={`min-h-[40px] px-3 text-xs font-semibold rounded-md transition-colors ${
                    settings.flavor === 'free'
                      ? 'bg-[#FFB020] text-[#0E1116]'
                      : 'text-[#9AA3B2] hover:text-[#F2F4F8]'
                  }`}
                >
                  Free
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ ...settings, flavor: 'pro' })}
                  className={`min-h-[40px] px-3 text-xs font-semibold rounded-md transition-colors ${
                    settings.flavor === 'pro'
                      ? 'bg-[#4CC9F0] text-[#0E1116]'
                      : 'text-[#9AA3B2] hover:text-[#F2F4F8]'
                  }`}
                >
                  Pro
                </button>
              </div>
            </div>
          </section>

          {/* About */}
          <section className="pt-4 border-t border-[#2A3242] space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F2F4F8]">
              <Info className="w-4 h-4 text-[#4CC9F0]" />
              Hakkında
            </div>
            <div className="text-sm text-[#9AA3B2] space-y-1">
              <p className="text-[#F2F4F8] font-medium">ULC Player · Sürüm 1.0.0</p>
              <p>Geliştirici: Mustafa ULUCA · ulcbilisim.com.tr</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setShowPrivacy((v) => !v)}
                className="min-h-[48px] inline-flex items-center gap-2 rounded-xl border border-[#2A3242] bg-[#0E1116] px-4 text-sm text-[#F2F4F8] hover:border-[#4CC9F0] transition-colors"
              >
                <ShieldCheck className="w-4 h-4 text-[#4CC9F0]" />
                {showPrivacy ? 'Gizlilik Politikasını Gizle' : 'Gizlilik Politikası'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPortal();
                }}
                className="min-h-[48px] inline-flex items-center gap-2 rounded-xl border border-[#2A3242] px-4 text-sm text-[#FFB020] hover:bg-[#FFB020]/10 transition-colors"
              >
                Hesap ve UMP İzin Yönetimi
              </button>
            </div>

            {showPrivacy && (
              <div className="rounded-xl border border-[#2A3242] bg-[#0E1116] p-4 text-xs leading-relaxed text-[#9AA3B2] space-y-2">
                <p className="text-[#F2F4F8] font-semibold">ULC Player Gizlilik Özeti</p>
                <p>
                  Yerel müzik dosyalarınız (mp3/wav) ve BPM analiz verileri yalnızca cihazınızda işlenir,
                  sunuculara yüklenmez. YouTube sekmesi yalnızca resmi YouTube IFrame oynatıcısını ekran
                  açıkken kullanır; video veya ses indirme, MP3/.ulp dönüşümü ve arka plan YouTube
                  oynatma yapılmaz.
                </p>
                <p>
                  Free sürümde reklamlar Google UMP izin formu ve kullanıcının yaş doğrulama seviyesine
                  (13–17 / 18+) göre sınırlandırılır; Pro sürümde reklam SDK’sı bulunmaz.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
