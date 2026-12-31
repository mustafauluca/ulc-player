import { useEffect, useState } from 'react';
import { Check, Copy, Download, FileCode2 } from 'lucide-react';

interface PhpFile {
  path: string;
  language: string;
  description: string;
  content: string;
}

export function PhpCodeWorkspace() {
  const [files, setFiles] = useState<PhpFile[]>([]);
  const [selectedPath, setSelectedPath] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch('/api/php/files')
      .then((r) => r.json())
      .then((d: { files: PhpFile[] }) => {
        setFiles(d.files || []);
        if (d.files && d.files.length > 0) {
          setSelectedPath(d.files[0].path);
        }
      })
      .catch(() => {
        // ignore
      });
  }, []);

  const current = files.find((f) => f.path === selectedPath) || files[0];

  const handleCopy = async () => {
    if (!current) return;
    try {
      await navigator.clipboard.writeText(current.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F2F4F8] tracking-tight">
            PHP + SQLite Pro Lisans ve Ödeme Takip Paneli
          </h1>
          <p className="text-sm text-[#9AA3B2] mt-1">
            PHP 8+ · PDO SQLite · Giriş &amp; Müşteri Ekranı · Pro Lisans Süresi · Aylık / Yıllık
            Ödeme İndirimi · Ödeme Durumu Takibi · Mobil API
          </p>
        </div>
        <a
          href="/api/php/download"
          className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#10B981] px-6 text-sm font-semibold text-[#081312] hover:bg-[#34D399] transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          PHP Paneli İndir (.zip)
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[310px_1fr] gap-6">
        <div className="rounded-2xl border border-[#2A3242] bg-[#1A1F29] p-3 space-y-1 max-h-[680px] overflow-y-auto">
          {files.map((f) => {
            const active = f.path === current?.path;
            return (
              <button
                key={f.path}
                type="button"
                onClick={() => setSelectedPath(f.path)}
                className={`w-full min-h-[48px] flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors ${
                  active
                    ? 'bg-[#0E1116] text-[#10B981] border border-[#2A3242]'
                    : 'text-[#9AA3B2] hover:text-[#F2F4F8] hover:bg-[#0E1116]/50 border border-transparent'
                }`}
              >
                <FileCode2 className="w-4 h-4 mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-mono truncate">{f.path}</div>
                  <div className="text-[11px] text-[#9AA3B2] truncate">{f.description}</div>
                </div>
              </button>
            );
          })}
        </div>

        {current && (
          <div className="rounded-2xl border border-[#2A3242] bg-[#1A1F29] overflow-hidden min-w-0">
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#2A3242]">
              <div className="min-w-0">
                <p className="text-xs font-mono text-[#F2F4F8] truncate">{current.path}</p>
                <p className="text-xs text-[#9AA3B2] truncate">{current.description}</p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[#2A3242] bg-[#0E1116] px-4 text-xs font-medium text-[#F2F4F8] hover:border-[#10B981] whitespace-nowrap shrink-0"
              >
                {copied ? <Check className="w-4 h-4 text-[#10B981]" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Kopyalandı' : 'Kopyala'}
              </button>
            </div>
            <pre className="p-4 text-xs font-mono leading-relaxed text-[#F2F4F8] bg-[#0E1116] overflow-x-auto max-h-[600px] overflow-y-auto">
              <code>{current.content}</code>
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
