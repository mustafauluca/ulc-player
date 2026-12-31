import fs from 'fs';
import path from 'path';

export interface PhpProjectFile {
  path: string;
  language: string;
  description: string;
  content: string;
}

const DESCRIPTION_MAP: Record<string, string> = {
  'README.md': 'Kurulum, cPanel/Apache/Nginx ve API belgeleri',
  '.htaccess': 'Apache güvenlik kuralları (data/, includes/, config.php kapalı)',
  'data/.htaccess': 'SQLite veritabanı dosyasına doğrudan erişimi engeller',
  'config.php': 'Para birimi, saat dilimi, SQLite yolu ve varsayılan yıllık indirim',
  'includes/db.php': 'PDO SQLite bağlantısı, şema ve varsayılan Pro planları',
  'includes/auth.php': 'Güvenli oturum, Argon2id/Bcrypt şifre, CSRF ve rol kontrolü',
  'includes/helpers.php': 'XSS kaçış, yıllık indirim hesaplayıcı, lisans üreteci ve durum rozetleri',
  'includes/layout.php': 'Koyu tema üst menü, bildirim ve sayfa şablonu',
  'index.php': 'İlk kurulum (yönetici şifre belirleme) ve ortak giriş ekranı',
  'logout.php': 'CSRF korumalı oturum kapatma',
  'dashboard.php': 'Gelir, bekleyen ödeme, aktif Pro lisans ve yaklaşan bitiş özeti',
  'plans.php': 'Aylık ücret, yıllık ödeme indirimi (%) ve paket yönetimi',
  'customers.php': 'Müşteri ekleme, arama, şifre sıfırlama ve durum yönetimi',
  'subscriptions.php': 'Pro lisans anahtarı, aylık/yıllık abonelik süresi ve yenileme',
  'payments.php': 'Ödendi / Bekliyor / Ödenmedi / İade takibi ve dekont referansları',
  'account.php': 'Müşteri paneli: lisans anahtarı, kalan süre ve ödeme geçmişi',
  'api/verify_license.php': 'Android & iOS için JSON Pro lisans doğrulama API uç noktası',
};

function detectLanguage(filePath: string): string {
  if (filePath.endsWith('.php')) return 'php';
  if (filePath.endsWith('.md')) return 'markdown';
  if (filePath.endsWith('.htaccess')) return 'apache';
  return 'text';
}

function collectFiles(
  rootDir: string,
  currentDir: string,
  prefix: string,
  out: PhpProjectFile[]
): void {
  if (!fs.existsSync(currentDir)) return;
  const resolvedRoot = path.resolve(rootDir);
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });

  for (const entry of entries) {
    const absPath = path.resolve(currentDir, entry.name);
    if (!absPath.startsWith(resolvedRoot + path.sep)) continue;
    const relPath = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      collectFiles(rootDir, absPath, relPath, out);
    } else if (entry.isFile()) {
      out.push({
        path: relPath,
        language: detectLanguage(relPath),
        description: DESCRIPTION_MAP[relPath] || 'PHP portal dosyası',
        content: fs.readFileSync(absPath, 'utf-8'),
      });
    }
  }
}

function loadPhpProjectFiles(): PhpProjectFile[] {
  const phpRoot = path.resolve(process.cwd(), 'php-portal');
  const files: PhpProjectFile[] = [];
  collectFiles(phpRoot, phpRoot, '', files);
  files.sort((a, b) => {
    if (a.path === 'README.md') return -1;
    if (b.path === 'README.md') return 1;
    return a.path.localeCompare(b.path);
  });
  return files;
}

export const PHP_PROJECT_FILES: PhpProjectFile[] = loadPhpProjectFiles();
