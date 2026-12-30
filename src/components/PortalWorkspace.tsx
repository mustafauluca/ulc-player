import { FormEvent, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  Lock,
  LogOut,
  Megaphone,
  ShieldBan,
  Trash2,
  Upload,
  UserCheck,
  Users,
} from 'lucide-react';
import { AdsConfigResponse, BootstrapInfo, PortalUser, YouTubeReferenceItem } from '../types/ulc';

type PortalSection = 'account' | 'wizard' | 'users' | 'ads' | 'copyright';

interface PortalWorkspaceProps {
  authToken: string | null;
  currentUser: PortalUser | null;
  bootstrap: BootstrapInfo | null;
  flavorPreview: 'free' | 'pro';
  onAuthChange: (token: string | null, user: PortalUser | null) => void;
  onRefreshBootstrap: () => Promise<void>;
}

interface CopyrightBlock {
  videoId: string;
  sourceUrl: string;
  reason: string;
  blockedAt: string;
}

interface MigrationLog {
  id: string;
  direction: string;
  row_count: number;
  checksum: string;
  created_at: string;
}

export function PortalWorkspace({
  authToken,
  currentUser,
  bootstrap,
  flavorPreview,
  onAuthChange,
  onRefreshBootstrap,
}: PortalWorkspaceProps) {
  const [section, setSection] = useState<PortalSection>('account');
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'reset'>('login');

  // Auth forms
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [birthYear, setBirthYear] = useState(1998);
  const [verifyTokenInput, setVerifyTokenInput] = useState('');
  const [resetTokenInput, setResetTokenInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [previewTokenHint, setPreviewTokenHint] = useState<string | null>(null);

  // Admin gate
  const [adminPassword, setAdminPassword] = useState('');
  const [adminUsers, setAdminUsers] = useState<PortalUser[]>([]);

  // Ads config
  const [adsLivePreview, setAdsLivePreview] = useState<AdsConfigResponse | null>(null);
  const [adsForm, setAdsForm] = useState({
    adsEnabled: true,
    firstLaunchOnly: true,
    interstitialUnitId: 'ca-app-pub-3940256099942544/1033173712',
    bannerUnitId: 'ca-app-pub-3940256099942544/6300978111',
    euUmpEnabled: true,
    maxAdContentRating: 'PG' as 'G' | 'PG' | 'T' | 'MA',
    underageRating: 'G' as 'G' | 'PG',
  });

  // Copyright
  const [blockInput, setBlockInput] = useState('');
  const [blockReason, setBlockReason] = useState('Telif hakkı bildirimi');
  const [copyrightBlocks, setCopyrightBlocks] = useState<CopyrightBlock[]>([]);
  const [copyrightRefs, setCopyrightRefs] = useState<YouTubeReferenceItem[]>([]);

  // Wizard / DB migration
  const [selectedEngine, setSelectedEngine] = useState<'sqlite' | 'mysql'>(
    bootstrap?.activeDbEngine || 'sqlite'
  );
  const [mysqlHost, setMysqlHost] = useState(bootstrap?.mysqlTarget?.host || '');
  const [mysqlPort, setMysqlPort] = useState(bootstrap?.mysqlTarget?.port || 3306);
  const [mysqlDatabase, setMysqlDatabase] = useState(bootstrap?.mysqlTarget?.database || 'ulc_player');
  const [mysqlUser, setMysqlUser] = useState(bootstrap?.mysqlTarget?.username || '');
  const [migrationLogs, setMigrationLogs] = useState<MigrationLog[]>([]);

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isAdmin = currentUser?.role === 'admin';

  useEffect(() => {
    if (bootstrap) {
      setSelectedEngine(bootstrap.activeDbEngine);
      if (bootstrap.mysqlTarget) {
        setMysqlHost(bootstrap.mysqlTarget.host || '');
        setMysqlPort(bootstrap.mysqlTarget.port || 3306);
        setMysqlDatabase(bootstrap.mysqlTarget.database || 'ulc_player');
        setMysqlUser(bootstrap.mysqlTarget.username || '');
      }
    }
  }, [bootstrap]);

  const fetchAdsPreview = async () => {
    try {
      const ageTier = currentUser?.ageTier || '18+';
      const res = await fetch(`/api/ads/config?flavor=${flavorPreview}&ageTier=${ageTier}&eea=true`);
      if (res.ok) {
        const data = (await res.json()) as AdsConfigResponse;
        setAdsLivePreview(data);
        if (data.flavor === 'free' && data.interstitialUnitId && data.bannerUnitId) {
          setAdsForm({
            adsEnabled: data.adsEnabled,
            firstLaunchOnly: Boolean(data.firstLaunchOnly),
            interstitialUnitId: data.interstitialUnitId,
            bannerUnitId: data.bannerUnitId,
            euUmpEnabled: Boolean(data.euUmpEnabled),
            maxAdContentRating: (data.maxAdContentRating as 'G' | 'PG' | 'T' | 'MA') || 'PG',
            underageRating: 'G',
          });
        }
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void fetchAdsPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flavorPreview, currentUser?.ageTier]);

  const loadAdminData = async () => {
    if (!authToken || !isAdmin) return;
    try {
      const [uRes, cRes, lRes] = await Promise.all([
        fetch('/api/admin/users', { headers: { Authorization: `Bearer ${authToken}` } }),
        fetch('/api/admin/copyright', { headers: { Authorization: `Bearer ${authToken}` } }),
        fetch('/api/admin/db/logs', { headers: { Authorization: `Bearer ${authToken}` } }),
      ]);
      if (uRes.ok) {
        const d = (await uRes.json()) as { users: PortalUser[] };
        setAdminUsers(d.users);
      }
      if (cRes.ok) {
        const d = (await cRes.json()) as {
          blocks: CopyrightBlock[];
          references: YouTubeReferenceItem[];
        };
        setCopyrightBlocks(d.blocks);
        setCopyrightRefs(d.references);
      }
      if (lRes.ok) {
        const d = (await lRes.json()) as { logs: MigrationLog[] };
        setMigrationLogs(d.logs);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (isAdmin && authToken) {
      void loadAdminData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, authToken]);

  const flash = (msg: string | null, err: string | null) => {
    setStatusMsg(msg);
    setErrorMsg(err);
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    flash(null, null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, displayName, birthYear: Number(birthYear) }),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: PortalUser;
        previewVerificationToken?: string;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        flash(null, data.error || 'Kayıt başarısız oldu.');
        return;
      }
      onAuthChange(data.token, data.user);
      if (data.previewVerificationToken) {
        setVerifyTokenInput(data.previewVerificationToken);
        setPreviewTokenHint(
          `Önizleme doğrulama kodu (SMTP bağlı değil): ${data.previewVerificationToken}`
        );
      }
      flash('Hesabınız oluşturuldu. E-posta doğrulamasını tamamlayabilirsiniz.', null);
      await onRefreshBootstrap();
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    flash(null, null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { token?: string; user?: PortalUser; error?: string };
      if (!res.ok || !data.token || !data.user) {
        flash(null, data.error || 'Giriş yapılamadı.');
        return;
      }
      onAuthChange(data.token, data.user);
      flash('Oturum açıldı.', null);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEmail = async (e: FormEvent) => {
    e.preventDefault();
    flash(null, null);
    const res = await fetch('/api/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: verifyTokenInput }),
    });
    const data = (await res.json()) as { user?: PortalUser; error?: string };
    if (!res.ok) {
      flash(null, data.error || 'E-posta doğrulanamadı.');
      return;
    }
    if (data.user) onAuthChange(authToken, data.user);
    setPreviewTokenHint(null);
    flash('E-posta adresiniz doğrulandı.', null);
  };

  const handleRequestReset = async () => {
    flash(null, null);
    const res = await fetch('/api/auth/request-reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = (await res.json()) as {
      message?: string;
      previewResetToken?: string;
      error?: string;
    };
    if (!res.ok) {
      flash(null, data.error || 'Sıfırlama isteği gönderilemedi.');
      return;
    }
    if (data.previewResetToken) {
      setResetTokenInput(data.previewResetToken);
      setPreviewTokenHint(`Önizleme sıfırlama kodu: ${data.previewResetToken}`);
    }
    flash(data.message || 'Parola sıfırlama kodu oluşturuldu.', null);
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    flash(null, null);
    const res = await fetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: resetTokenInput, newPassword: newPasswordInput }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      flash(null, data.error || 'Parola sıfırlanamadı.');
      return;
    }
    setPreviewTokenHint(null);
    setAuthMode('login');
    flash('Parolanız güncellendi. Yeni parolanızla giriş yapabilirsiniz.', null);
  };

  const handleUpdatePrivacy = async (umpConsent: 'accepted' | 'rejected') => {
    if (!authToken) return;
    flash(null, null);
    const res = await fetch('/api/auth/privacy', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ umpConsent }),
    });
    const data = (await res.json()) as { user?: PortalUser; error?: string };
    if (res.ok && data.user) {
      onAuthChange(authToken, data.user);
      flash('AB UMP izin tercihiniz kaydedildi.', null);
    } else {
      flash(null, data.error || 'Güncellenemedi.');
    }
  };

  const handleAdminSetupOrLogin = async (e: FormEvent) => {
    e.preventDefault();
    flash(null, null);
    const endpoint = bootstrap?.adminConfigured ? '/api/admin/login' : '/api/admin/claim';
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: adminPassword }),
    });
    const data = (await res.json()) as { token?: string; error?: string };
    if (!res.ok || !data.token) {
      flash(null, data.error || 'Yönetici doğrulaması başarısız.');
      return;
    }
    const adminUser: PortalUser = {
      id: '__admin__',
      email: 'admin@ulcbilisim.com.tr',
      displayName: 'Yönetici',
      role: 'admin',
      emailVerified: true,
      birthYear: 1990,
      ageTier: '18+',
      umpConsent: 'accepted',
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    onAuthChange(data.token, adminUser);
    setAdminPassword('');
    await onRefreshBootstrap();
    flash(
      bootstrap?.adminConfigured
        ? 'Yönetici oturumu açıldı.'
        : 'İlk yönetici şifresi güvenli olarak oluşturuldu ve oturum açıldı.',
      null
    );
  };

  const handleLogout = async () => {
    if (authToken) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
    }
    onAuthChange(null, null);
    setAdminUsers([]);
    flash('Oturum kapatıldı.', null);
  };

  const handleSaveEngine = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken || !isAdmin) {
      flash(null, 'Veritabanı ayarlarını kaydetmek için yönetici girişi yapın.');
      return;
    }
    flash(null, null);
    const res = await fetch('/api/install/complete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        engine: selectedEngine,
        mysqlTarget: {
          host: mysqlHost,
          port: Number(mysqlPort),
          database: mysqlDatabase,
          username: mysqlUser,
          ssl: true,
        },
      }),
    });
    const data = (await res.json()) as { checksum?: string; error?: string };
    if (!res.ok) {
      flash(null, data.error || 'Motor değiştirilemedi.');
      return;
    }
    await onRefreshBootstrap();
    await loadAdminData();
    flash(
      `Veritabanı profili güncellendi (${selectedEngine.toUpperCase()}). SHA-256: ${data.checksum?.slice(0, 12)}`,
      null
    );
  };

  const downloadExport = async (format: 'json' | 'mysql' | 'sqlite-sql' | 'sqlite-bin') => {
    if (!authToken || !isAdmin) return;
    const res = await fetch(`/api/admin/db/export?format=${format}`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (!res.ok) {
      flash(null, 'Dışa aktarma başarısız.');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      format === 'mysql'
        ? 'ulcplayer-mysql-migration.sql'
        : format === 'sqlite-sql'
        ? 'ulcplayer-sqlite-dump.sql'
        : format === 'sqlite-bin'
        ? 'ulcplayer.sqlite'
        : 'ulcplayer-snapshot.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportSnapshot = async (file: File | undefined) => {
    if (!file || !authToken || !isAdmin) return;
    flash(null, null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const res = await fetch('/api/admin/db/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(parsed),
      });
      const data = (await res.json()) as { importedCount?: number; error?: string };
      if (!res.ok) {
        flash(null, data.error || 'İçe aktarma başarısız.');
        return;
      }
      await loadAdminData();
      await onRefreshBootstrap();
      flash(`${data.importedCount ?? 0} kayıt başarıyla içe aktarıldı.`, null);
    } catch {
      flash(null, 'Geçersiz JSON veri paketi.');
    }
  };

  const handleToggleUserStatus = async (u: PortalUser) => {
    if (!authToken) return;
    const nextStatus = u.status === 'active' ? 'suspended' : 'active';
    await fetch(`/api/admin/users/${encodeURIComponent(u.id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ status: nextStatus }),
    });
    await loadAdminData();
  };

  const handleDeleteUser = async (id: string) => {
    if (!authToken) return;
    await fetch(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    await loadAdminData();
    await onRefreshBootstrap();
  };

  const handleSaveAdsConfig = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken || !isAdmin) return;
    flash(null, null);
    const res = await fetch('/api/admin/ads/config', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(adsForm),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      flash(null, data.error || 'Reklam ayarları kaydedilemedi.');
      return;
    }
    await fetchAdsPreview();
    flash('Reklam yapılandırması (/api/ads/config) güncellendi.', null);
  };

  const handleBlockSource = async (sourceUrlOrId: string, reason: string) => {
    if (!authToken || !isAdmin) return;
    flash(null, null);
    const res = await fetch('/api/admin/copyright/block', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ sourceUrlOrId, reason }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      flash(null, data.error || 'Engelleme başarısız.');
      return;
    }
    setBlockInput('');
    await loadAdminData();
    await onRefreshBootstrap();
    flash('Kaynak global telif engelleme listesine eklendi.', null);
  };

  const handleUnblockSource = async (videoId: string) => {
    if (!authToken || !isAdmin) return;
    await fetch(`/api/admin/copyright/block/${encodeURIComponent(videoId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    await loadAdminData();
    await onRefreshBootstrap();
  };

  const navItems: Array<{ id: PortalSection; label: string; icon: typeof Users }> = [
    { id: 'account', label: 'Hesap ve Oturum', icon: UserCheck },
    { id: 'wizard', label: 'Kurulum ve Veri Taşıma', icon: Database },
    { id: 'users', label: 'Kullanıcı Yönetimi', icon: Users },
    { id: 'ads', label: 'Reklam Yönetimi', icon: Megaphone },
    { id: 'copyright', label: 'Telif ve Engelleme', icon: ShieldBan },
  ];

  const renderAdminGate = () => (
    <div className="rounded-2xl border border-[#2A3242] bg-[#1A1F29] p-6 max-w-lg space-y-4">
      <div className="flex items-center gap-2 text-[#FFB020]">
        <Lock className="w-5 h-5" />
        <h3 className="font-display text-lg font-bold text-[#F2F4F8]">
          {bootstrap?.adminConfigured ? 'Yönetici Girişi' : 'İlk Kurulum Yönetici Şifresi'}
        </h3>
      </div>
      <p className="text-sm text-[#9AA3B2]">
        {bootstrap?.adminConfigured
          ? 'Bu yönetim alanına erişmek için yönetici şifresini girin.'
          : 'ADMIN_PASSCODE ortam değişkeni ayarlı değil. İlk yönetici şifrenizi şimdi oluşturup paneli kilitleyebilirsiniz.'}
      </p>
      <form onSubmit={handleAdminSetupOrLogin} className="space-y-3">
        <input
          type="password"
          value={adminPassword}
          onChange={(e) => setAdminPassword(e.target.value)}
          placeholder="En az 8 karakter şifre"
          className="w-full min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-sm text-[#F2F4F8] focus:outline-none focus:border-[#FFB020]"
          required
        />
        <button
          type="submit"
          className="min-h-[48px] px-6 rounded-xl bg-[#FFB020] text-[#0E1116] text-sm font-semibold hover:bg-[#FFC14D] transition-colors"
        >
          {bootstrap?.adminConfigured ? 'Yönetici Oturumu Aç' : 'Yönetici Şifresini Oluştur'}
        </button>
      </form>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-8 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F2F4F8] tracking-tight">
            ULC Web Portal ve Yönetim Merkezi
          </h1>
          <p className="text-sm text-[#9AA3B2] mt-1">
            ulcbilisim.com.tr/ulcplayer/ · ulcbilisim.com.tr/ads/ · Yaş doğrulaması ve UMP izin altyapısı
          </p>
        </div>
        {currentUser && (
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-semibold text-[#F2F4F8]">{currentUser.displayName}</p>
              <p className="text-xs text-[#9AA3B2]">
                {currentUser.email} · {currentUser.role === 'admin' ? 'Yönetici' : currentUser.ageTier}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="min-h-[48px] inline-flex items-center gap-2 rounded-xl border border-[#2A3242] bg-[#1A1F29] px-4 text-sm text-[#9AA3B2] hover:text-[#F2F4F8]"
            >
              <LogOut className="w-4 h-4" />
              Çıkış
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
        {/* Sidebar */}
        <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  flash(null, null);
                }}
                className={`min-h-[48px] flex items-center gap-3 px-4 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 text-left ${
                  active
                    ? 'bg-[#1A1F29] text-[#FFB020] border border-[#2A3242]'
                    : 'text-[#9AA3B2] hover:text-[#F2F4F8] hover:bg-[#1A1F29]/50 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Content */}
        <div className="space-y-6 min-w-0">
          {errorMsg && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              {errorMsg}
            </div>
          )}
          {statusMsg && (
            <div className="rounded-xl border border-[#4CC9F0]/40 bg-[#4CC9F0]/10 px-4 py-3 text-sm text-[#F2F4F8]">
              {statusMsg}
            </div>
          )}
          {previewTokenHint && (
            <div className="rounded-xl border border-[#FFB020]/40 bg-[#FFB020]/10 px-4 py-3 text-xs font-mono text-[#F2F4F8] break-all">
              {previewTokenHint}
            </div>
          )}

          {/* ACCOUNT SECTION */}
          {section === 'account' && (
            <div className="space-y-6">
              {!currentUser ? (
                <div className="rounded-2xl border border-[#2A3242] bg-[#1A1F29] p-6 max-w-xl space-y-5">
                  <div className="flex items-center gap-1 rounded-xl bg-[#0E1116] p-1">
                    {[
                      { id: 'login' as const, label: 'Giriş Yap' },
                      { id: 'register' as const, label: 'Üye Ol' },
                      { id: 'reset' as const, label: 'Parola Sıfırla' },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setAuthMode(t.id);
                          flash(null, null);
                        }}
                        className={`flex-1 min-h-[44px] rounded-lg text-sm font-medium transition-colors ${
                          authMode === t.id
                            ? 'bg-[#1A1F29] text-[#FFB020]'
                            : 'text-[#9AA3B2] hover:text-[#F2F4F8]'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {authMode === 'login' && (
                    <form onSubmit={handleLogin} className="space-y-3">
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="E-posta adresiniz"
                        className="w-full min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-sm text-[#F2F4F8] focus:outline-none focus:border-[#FFB020]"
                        required
                      />
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Parolanız"
                        className="w-full min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-sm text-[#F2F4F8] focus:outline-none focus:border-[#FFB020]"
                        required
                      />
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full min-h-[48px] rounded-xl bg-[#FFB020] text-[#0E1116] text-sm font-semibold hover:bg-[#FFC14D] transition-colors"
                      >
                        {loading ? 'Giriş yapılıyor...' : 'Oturum Aç'}
                      </button>
                    </form>
                  )}

                  {authMode === 'register' && (
                    <form onSubmit={handleRegister} className="space-y-3">
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Ad Soyad"
                        className="w-full min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-sm text-[#F2F4F8] focus:outline-none focus:border-[#FFB020]"
                        required
                      />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="E-posta adresiniz"
                        className="w-full min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-sm text-[#F2F4F8] focus:outline-none focus:border-[#FFB020]"
                        required
                      />
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Parola (en az 8 karakter)"
                        className="w-full min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-sm text-[#F2F4F8] focus:outline-none focus:border-[#FFB020]"
                        minLength={8}
                        required
                      />
                      <div className="space-y-1">
                        <label className="text-xs text-[#9AA3B2]">
                          Doğum Yılı (Yaş doğrulaması ve reklam içerik seviyesi için)
                        </label>
                        <input
                          type="number"
                          min={1920}
                          max={new Date().getFullYear() - 13}
                          value={birthYear}
                          onChange={(e) => setBirthYear(Number(e.target.value))}
                          className="w-full min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-sm font-mono tabular-nums text-[#F2F4F8] focus:outline-none focus:border-[#FFB020]"
                          required
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full min-h-[48px] rounded-xl bg-[#FFB020] text-[#0E1116] text-sm font-semibold hover:bg-[#FFC14D] transition-colors"
                      >
                        {loading ? 'Kaydediliyor...' : 'Hesap Oluştur'}
                      </button>
                    </form>
                  )}

                  {authMode === 'reset' && (
                    <div className="space-y-4">
                      <div className="flex gap-2">
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="Kayıtlı e-posta"
                          className="flex-1 min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-sm text-[#F2F4F8]"
                        />
                        <button
                          type="button"
                          onClick={() => void handleRequestReset()}
                          className="min-h-[48px] px-4 rounded-xl border border-[#2A3242] text-sm font-medium text-[#4CC9F0] whitespace-nowrap shrink-0"
                        >
                          Kod Üret
                        </button>
                      </div>
                      <form onSubmit={handleResetPassword} className="space-y-3">
                        <input
                          type="text"
                          value={resetTokenInput}
                          onChange={(e) => setResetTokenInput(e.target.value)}
                          placeholder="Sıfırlama kodu"
                          className="w-full min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-sm font-mono text-[#F2F4F8]"
                          required
                        />
                        <input
                          type="password"
                          value={newPasswordInput}
                          onChange={(e) => setNewPasswordInput(e.target.value)}
                          placeholder="Yeni parola (en az 8 karakter)"
                          minLength={8}
                          className="w-full min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-sm text-[#F2F4F8]"
                          required
                        />
                        <button
                          type="submit"
                          className="w-full min-h-[48px] rounded-xl bg-[#4CC9F0] text-[#0E1116] text-sm font-semibold"
                        >
                          Parolayı Güncelle
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="rounded-2xl border border-[#2A3242] bg-[#1A1F29] p-6 space-y-4">
                    <h3 className="font-display text-lg font-bold text-[#F2F4F8]">Profil ve Doğrulama</h3>
                    <div className="space-y-2 text-sm">
                      <p className="text-[#9AA3B2]">
                        E-posta: <span className="text-[#F2F4F8]">{currentUser.email}</span>
                      </p>
                      <p className="text-[#9AA3B2]">
                        Doğrulama:{' '}
                        <span className={currentUser.emailVerified ? 'text-[#4CC9F0]' : 'text-[#FFB020]'}>
                          {currentUser.emailVerified ? 'Doğrulandı' : 'Bekliyor'}
                        </span>
                      </p>
                      <p className="text-[#9AA3B2]">
                        Yaş Grubu:{' '}
                        <span className="font-mono text-[#F2F4F8]">
                          {currentUser.ageTier} ({currentUser.birthYear})
                        </span>
                      </p>
                    </div>

                    {!currentUser.emailVerified && currentUser.id !== '__admin__' && (
                      <form onSubmit={handleVerifyEmail} className="flex gap-2 pt-2">
                        <input
                          type="text"
                          value={verifyTokenInput}
                          onChange={(e) => setVerifyTokenInput(e.target.value)}
                          placeholder="Doğrulama kodu"
                          className="flex-1 min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-xs font-mono text-[#F2F4F8]"
                        />
                        <button
                          type="submit"
                          className="min-h-[48px] px-4 rounded-xl bg-[#4CC9F0] text-[#0E1116] text-xs font-semibold whitespace-nowrap shrink-0"
                        >
                          Doğrula
                        </button>
                      </form>
                    )}
                  </div>

                  <div className="rounded-2xl border border-[#2A3242] bg-[#1A1F29] p-6 space-y-4">
                    <h3 className="font-display text-lg font-bold text-[#F2F4F8]">
                      AB UMP İzin Formu Tercihi
                    </h3>
                    <p className="text-sm text-[#9AA3B2]">
                      Free sürümde AB/EEA kullanıcıları için reklam kişiselleştirme izni Google UMP
                      üzerinden yönetilir. Güncel durum:{' '}
                      <span className="text-[#F2F4F8] font-medium">
                        {currentUser.umpConsent === 'accepted'
                          ? 'Kabul Edildi'
                          : currentUser.umpConsent === 'rejected'
                          ? 'Yalnızca Kişiselleştirilmemiş'
                          : 'Bekliyor'}
                      </span>
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleUpdatePrivacy('accepted')}
                        className="min-h-[48px] px-4 rounded-xl bg-[#FFB020] text-[#0E1116] text-sm font-semibold"
                      >
                        Kişiselleştirmeyi Kabul Et
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleUpdatePrivacy('rejected')}
                        className="min-h-[48px] px-4 rounded-xl border border-[#2A3242] text-sm text-[#F2F4F8]"
                      >
                        Sadece Temel Reklam
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* INSTALL WIZARD & SQLITE <-> MYSQL MIGRATION */}
          {section === 'wizard' && (
            !isAdmin ? (
              renderAdminGate()
            ) : (
              <div className="space-y-6">
                <form
                  onSubmit={handleSaveEngine}
                  className="rounded-2xl border border-[#2A3242] bg-[#1A1F29] p-6 space-y-5"
                >
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#F2F4F8]">
                      Kurulum Sihirbazı · SQLite ve MySQL Geçişi
                    </h2>
                    <p className="text-sm text-[#9AA3B2] mt-1">
                      Bu canlı önizleme ortamı gerçek SQLite motoruyla (sql.js) çalışır. MySQL
                      sunucusuna geçmek veya geri dönmek için profili kaydedip SQL / JSON taşıma
                      paketini dışa veya içe aktarabilirsiniz.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(['sqlite', 'mysql'] as const).map((eng) => (
                      <button
                        key={eng}
                        type="button"
                        onClick={() => setSelectedEngine(eng)}
                        className={`min-h-[72px] rounded-xl border p-4 text-left transition-colors ${
                          selectedEngine === eng
                            ? 'border-[#FFB020] bg-[#FFB020]/10'
                            : 'border-[#2A3242] bg-[#0E1116]'
                        }`}
                      >
                        <div className="font-display text-base font-bold text-[#F2F4F8]">
                          {eng === 'sqlite' ? 'SQLite' : 'MySQL 8+'}
                        </div>
                        <div className="text-xs text-[#9AA3B2] mt-1">
                          {eng === 'sqlite'
                            ? 'Tek dosya, sıfır yapılandırma, hızlı başlangıç.'
                            : 'Çoklu sunucu ve yüksek eşzamanlılık için önerilir.'}
                        </div>
                      </button>
                    ))}
                  </div>

                  {selectedEngine === 'mysql' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={mysqlHost}
                        onChange={(e) => setMysqlHost(e.target.value)}
                        placeholder="MySQL Host (örn. db.ulcbilisim.com.tr)"
                        className="min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-sm text-[#F2F4F8]"
                      />
                      <input
                        type="number"
                        value={mysqlPort}
                        onChange={(e) => setMysqlPort(Number(e.target.value))}
                        placeholder="Port (3306)"
                        className="min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-sm font-mono tabular-nums text-[#F2F4F8]"
                      />
                      <input
                        type="text"
                        value={mysqlDatabase}
                        onChange={(e) => setMysqlDatabase(e.target.value)}
                        placeholder="Veritabanı adı"
                        className="min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-sm text-[#F2F4F8]"
                      />
                      <input
                        type="text"
                        value={mysqlUser}
                        onChange={(e) => setMysqlUser(e.target.value)}
                        placeholder="Kullanıcı adı (şifre yalnızca sunucu .env dosyasından okunur)"
                        className="min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-sm text-[#F2F4F8]"
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    className="min-h-[48px] px-6 rounded-xl bg-[#FFB020] text-[#0E1116] text-sm font-semibold hover:bg-[#FFC14D] transition-colors"
                  >
                    Motor Profilini Kaydet
                  </button>
                </form>

                <div className="rounded-2xl border border-[#2A3242] bg-[#1A1F29] p-6 space-y-4">
                  <h3 className="font-display text-lg font-bold text-[#F2F4F8]">
                    Veri Taşıma (SQLite ↔ MySQL)
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void downloadExport('mysql')}
                      className="min-h-[48px] inline-flex items-center gap-2 rounded-xl border border-[#2A3242] bg-[#0E1116] px-4 text-sm text-[#F2F4F8] hover:border-[#FFB020]"
                    >
                      <Download className="w-4 h-4 text-[#FFB020]" />
                      MySQL (.sql) İndir
                    </button>
                    <button
                      type="button"
                      onClick={() => void downloadExport('sqlite-sql')}
                      className="min-h-[48px] inline-flex items-center gap-2 rounded-xl border border-[#2A3242] bg-[#0E1116] px-4 text-sm text-[#F2F4F8] hover:border-[#4CC9F0]"
                    >
                      <Download className="w-4 h-4 text-[#4CC9F0]" />
                      SQLite (.sql) İndir
                    </button>
                    <button
                      type="button"
                      onClick={() => void downloadExport('sqlite-bin')}
                      className="min-h-[48px] inline-flex items-center gap-2 rounded-xl border border-[#2A3242] bg-[#0E1116] px-4 text-sm text-[#F2F4F8] hover:border-[#4CC9F0]"
                    >
                      <Download className="w-4 h-4 text-[#4CC9F0]" />
                      SQLite (.sqlite)
                    </button>
                    <button
                      type="button"
                      onClick={() => void downloadExport('json')}
                      className="min-h-[48px] inline-flex items-center gap-2 rounded-xl border border-[#2A3242] bg-[#0E1116] px-4 text-sm text-[#F2F4F8]"
                    >
                      <Download className="w-4 h-4 text-[#9AA3B2]" />
                      JSON Snapshot
                    </button>
                    <label className="min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-[#4CC9F0] px-4 text-sm font-semibold text-[#0E1116] cursor-pointer hover:bg-[#6AD3F4]">
                      <Upload className="w-4 h-4" />
                      Snapshot İçe Aktar
                      <input
                        type="file"
                        accept=".json"
                        className="hidden"
                        onChange={(e) => void handleImportSnapshot(e.target.files?.[0])}
                      />
                    </label>
                  </div>

                  {migrationLogs.length > 0 && (
                    <div className="overflow-x-auto pt-2">
                      <table className="w-full text-left text-xs">
                        <thead className="text-[#9AA3B2] border-b border-[#2A3242]">
                          <tr>
                            <th className="py-2 pr-4 font-medium">İşlem</th>
                            <th className="py-2 pr-4 font-medium">Kayıt</th>
                            <th className="py-2 pr-4 font-medium">SHA-256 Özeti</th>
                            <th className="py-2 font-medium">Tarih</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#2A3242] font-mono tabular-nums text-[#F2F4F8]">
                          {migrationLogs.map((log) => (
                            <tr key={log.id}>
                              <td className="py-2.5 pr-4">{log.direction}</td>
                              <td className="py-2.5 pr-4">{log.row_count}</td>
                              <td className="py-2.5 pr-4 text-[#9AA3B2]">{log.checksum.slice(0, 16)}</td>
                              <td className="py-2.5 text-[#9AA3B2]">
                                {new Date(log.created_at).toLocaleString('tr-TR')}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )
          )}

          {/* USERS MANAGEMENT */}
          {section === 'users' && (
            !isAdmin ? (
              renderAdminGate()
            ) : (
              <div className="rounded-2xl border border-[#2A3242] bg-[#1A1F29] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-bold text-[#F2F4F8]">Kullanıcı Yönetimi</h2>
                  <span className="text-xs text-[#9AA3B2] tabular-nums">{adminUsers.length} kullanıcı</span>
                </div>
                {adminUsers.length === 0 ? (
                  <p className="text-sm text-[#9AA3B2] py-4">
                    Henüz kayıtlı kullanıcı yok. Hesap ve Oturum sekmesinden ilk üyeliği oluşturabilirsiniz.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="text-xs text-[#9AA3B2] border-b border-[#2A3242]">
                        <tr>
                          <th className="py-2 pr-4 font-medium">Kullanıcı</th>
                          <th className="py-2 pr-4 font-medium">Yaş Grubu</th>
                          <th className="py-2 pr-4 font-medium">Doğrulama</th>
                          <th className="py-2 pr-4 font-medium">Durum</th>
                          <th className="py-2 text-right font-medium">İşlemler</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#2A3242]">
                        {adminUsers.map((u) => (
                          <tr key={u.id}>
                            <td className="py-3 pr-4">
                              <div className="font-medium text-[#F2F4F8]">{u.displayName}</div>
                              <div className="text-xs text-[#9AA3B2]">{u.email}</div>
                            </td>
                            <td className="py-3 pr-4 font-mono tabular-nums text-xs text-[#F2F4F8]">
                              {u.ageTier}
                            </td>
                            <td className="py-3 pr-4 text-xs text-[#9AA3B2]">
                              {u.emailVerified ? 'Doğrulandı' : 'Bekliyor'}
                            </td>
                            <td className="py-3 pr-4 text-xs">
                              <span className={u.status === 'active' ? 'text-[#4CC9F0]' : 'text-red-400'}>
                                {u.status === 'active' ? 'Aktif' : 'Askıda'}
                              </span>
                            </td>
                            <td className="py-3 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void handleToggleUserStatus(u)}
                                  className="min-h-[40px] px-3 rounded-lg border border-[#2A3242] text-xs text-[#F2F4F8] hover:border-[#FFB020]"
                                >
                                  {u.status === 'active' ? 'Askıya Al' : 'Aktifleştir'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteUser(u.id)}
                                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#9AA3B2] hover:text-red-400"
                                  aria-label="Kullanıcıyı sil"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )
          )}

          {/* ADS MANAGEMENT */}
          {section === 'ads' && (
            <div className="space-y-6">
              {!isAdmin ? (
                renderAdminGate()
              ) : (
                <form
                  onSubmit={handleSaveAdsConfig}
                  className="rounded-2xl border border-[#2A3242] bg-[#1A1F29] p-6 space-y-4"
                >
                  <h2 className="font-display text-xl font-bold text-[#F2F4F8]">
                    Reklam Yönetimi (ulcbilisim.com.tr/ads/)
                  </h2>
                  <p className="text-sm text-[#9AA3B2]">
                    Geliştirmede Google resmi AdMob test kimliklerini kullanın. Pro sürüm bu uç noktadan
                    reklam SDK’sız yanıt alır.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-[#9AA3B2]">Test Geçiş Reklamı Birim Kimliği</label>
                      <input
                        type="text"
                        value={adsForm.interstitialUnitId}
                        onChange={(e) => setAdsForm({ ...adsForm, interstitialUnitId: e.target.value })}
                        className="w-full min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-xs font-mono text-[#F2F4F8]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-[#9AA3B2]">Test Banner Birim Kimliği</label>
                      <input
                        type="text"
                        value={adsForm.bannerUnitId}
                        onChange={(e) => setAdsForm({ ...adsForm, bannerUnitId: e.target.value })}
                        className="w-full min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-xs font-mono text-[#F2F4F8]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-[#9AA3B2]">18+ Maks. Reklam İçerik Derecesi</label>
                      <select
                        value={adsForm.maxAdContentRating}
                        onChange={(e) =>
                          setAdsForm({
                            ...adsForm,
                            maxAdContentRating: e.target.value as 'G' | 'PG' | 'T' | 'MA',
                          })
                        }
                        className="w-full min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-sm text-[#F2F4F8]"
                      >
                        <option value="G">G (Genel İzleyici)</option>
                        <option value="PG">PG</option>
                        <option value="T">T</option>
                        <option value="MA">MA</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-[#9AA3B2]">13–17 Yaş İçerik Derecesi</label>
                      <select
                        value={adsForm.underageRating}
                        onChange={(e) =>
                          setAdsForm({ ...adsForm, underageRating: e.target.value as 'G' | 'PG' })
                        }
                        className="w-full min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-sm text-[#F2F4F8]"
                      >
                        <option value="G">G (Önerilen)</option>
                        <option value="PG">PG</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-4 pt-1 text-sm">
                    <label className="flex items-center gap-2 text-[#F2F4F8] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={adsForm.adsEnabled}
                        onChange={(e) => setAdsForm({ ...adsForm, adsEnabled: e.target.checked })}
                        className="accent-[#FFB020] w-4 h-4"
                      />
                      Free Sürümde Reklam Aktif
                    </label>
                    <label className="flex items-center gap-2 text-[#F2F4F8] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={adsForm.firstLaunchOnly}
                        onChange={(e) => setAdsForm({ ...adsForm, firstLaunchOnly: e.target.checked })}
                        className="accent-[#FFB020] w-4 h-4"
                      />
                      Yalnızca İlk Açılışta Bir Kez
                    </label>
                    <label className="flex items-center gap-2 text-[#F2F4F8] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={adsForm.euUmpEnabled}
                        onChange={(e) => setAdsForm({ ...adsForm, euUmpEnabled: e.target.checked })}
                        className="accent-[#4CC9F0] w-4 h-4"
                      />
                      AB UMP İzin Formu Aktif
                    </label>
                  </div>
                  <button
                    type="submit"
                    className="min-h-[48px] px-6 rounded-xl bg-[#FFB020] text-[#0E1116] text-sm font-semibold"
                  >
                    Reklam Yapılandırmasını Kaydet
                  </button>
                </form>
              )}

              <div className="rounded-2xl border border-[#2A3242] bg-[#1A1F29] p-6 space-y-2">
                <div className="text-xs font-mono text-[#9AA3B2]">
                  GET /api/ads/config?flavor={flavorPreview}&amp;ageTier={currentUser?.ageTier || '18+'}&amp;eea=true
                </div>
                <pre className="rounded-xl bg-[#0E1116] border border-[#2A3242] p-4 text-xs font-mono text-[#4CC9F0] overflow-x-auto">
                  {JSON.stringify(adsLivePreview, null, 2)}
                </pre>
              </div>
            </div>
          )}

          {/* COPYRIGHT & BLOCKLIST */}
          {section === 'copyright' && (
            !isAdmin ? (
              renderAdminGate()
            ) : (
              <div className="space-y-6">
                <div className="rounded-2xl border border-[#2A3242] bg-[#1A1F29] p-6 space-y-4">
                  <h2 className="font-display text-xl font-bold text-[#F2F4F8]">
                    Telif Hakları ve Kaynak Engelleme Listesi
                  </h2>
                  <p className="text-sm text-[#9AA3B2]">
                    YouTube videolarının MP3 veya özel <span className="font-mono text-[#F2F4F8]">.ulp</span>{' '}
                    dosyalarına dönüştürülmesi telif ve hizmet koşulları gereği desteklenmez. Bunun
                    yerine kullanıcıların resmi YouTube kaynak bağlantıları kaydedilir ve telif talebi
                    gelen bağlantılar buradan tek tıkla engellenir.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={blockInput}
                      onChange={(e) => setBlockInput(e.target.value)}
                      placeholder="YouTube URL veya video ID"
                      className="flex-1 min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-sm text-[#F2F4F8]"
                    />
                    <input
                      type="text"
                      value={blockReason}
                      onChange={(e) => setBlockReason(e.target.value)}
                      placeholder="Engelleme nedeni"
                      className="sm:w-64 min-h-[48px] rounded-xl bg-[#0E1116] border border-[#2A3242] px-4 text-sm text-[#F2F4F8]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleBlockSource(blockInput, blockReason)}
                      className="min-h-[48px] px-5 rounded-xl bg-red-500 text-white text-sm font-semibold whitespace-nowrap shrink-0"
                    >
                      Engelle
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#2A3242] bg-[#1A1F29] p-6 space-y-3">
                  <h3 className="text-sm font-semibold text-[#F2F4F8]">Engellenmiş Bağlantılar</h3>
                  {copyrightBlocks.length === 0 ? (
                    <p className="text-sm text-[#9AA3B2]">Engellenmiş kaynak yok.</p>
                  ) : (
                    <div className="divide-y divide-[#2A3242]">
                      {copyrightBlocks.map((b) => (
                        <div key={b.videoId} className="flex items-center justify-between gap-3 py-3">
                          <div className="min-w-0">
                            <p className="text-sm font-mono text-[#F2F4F8] truncate">{b.videoId}</p>
                            <p className="text-xs text-[#9AA3B2] truncate">{b.reason}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleUnblockSource(b.videoId)}
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-[#2A3242] text-xs text-[#4CC9F0] whitespace-nowrap shrink-0"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            İzni Geri Ver
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-[#2A3242] bg-[#1A1F29] p-6 space-y-3">
                  <h3 className="text-sm font-semibold text-[#F2F4F8]">
                    Kullanıcı YouTube Kaynak Geçmişi
                  </h3>
                  {copyrightRefs.length === 0 ? (
                    <p className="text-sm text-[#9AA3B2]">Henüz kullanıcı kaynak kaydı yok.</p>
                  ) : (
                    <div className="divide-y divide-[#2A3242]">
                      {copyrightRefs.map((ref) => (
                        <div key={ref.id} className="flex items-center justify-between gap-3 py-3">
                          <div className="min-w-0">
                            <p className="text-sm text-[#F2F4F8] truncate">{ref.title}</p>
                            <p className="text-xs text-[#9AA3B2] truncate">
                              {ref.channelName} · {ref.userEmail} · {ref.videoId}
                            </p>
                          </div>
                          {ref.blocked ? (
                            <button
                              type="button"
                              onClick={() => void handleUnblockSource(ref.videoId)}
                              className="min-h-[40px] px-3 rounded-lg border border-[#2A3242] text-xs text-[#4CC9F0] whitespace-nowrap shrink-0"
                            >
                              İzni Geri Ver
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void handleBlockSource(ref.videoId, 'Telif hakkı talebi')}
                              className="min-h-[40px] px-3 rounded-lg border border-red-500/40 text-xs text-red-300 whitespace-nowrap shrink-0"
                            >
                              Engelle
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
