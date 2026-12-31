import fs from 'fs';
import path from 'path';

export interface IosProjectFile {
  path: string;
  language: string;
  description: string;
  content: string;
}

const DESCRIPTION_MAP: Record<string, string> = {
  'README.md': 'iOS proje kurulum, XcodeGen ve GitHub Actions belgeleri',
  'project.yml': 'XcodeGen Free, Pro ve Test hedef tanımları',
  'ULCPlayer/App/ULCPlayerApp.swift': 'SwiftUI giriş noktası ve dinamik yön kilidi (AppDelegate)',
  'ULCPlayer/Config/Free.xcconfig': 'Free sürüm paket adı ve derleme bayrağı',
  'ULCPlayer/Config/Pro.xcconfig': 'Pro sürüm paket adı ve derleme bayrağı',
  'ULCPlayer/Config/Info.plist': 'Arka plan ses, Dosyalar paylaşımı ve yön ayarları',
  'ULCPlayer/Theme/UlcTheme.swift': 'ULC Player koyu tema, Free (#FFB020) ve Pro (#10B981) paletleri',
  'ULCPlayer/Models/AudioModels.swift': 'Parça, klasör, liste, arşiv ve ayar veri modelleri',
  'ULCPlayer/Audio/CrossfadePlanner.swift': 'Akıllı / Normal / Kapalı eşit-güç crossfade motoru',
  'ULCPlayer/Audio/AudioScanner.swift': 'Security-scoped klasör ve Documents (.mp3 / .wav) tarayıcısı',
  'ULCPlayer/Audio/DualDeckAudioEngine.swift': 'Çift AVAudioPlayer oynatıcı, crossfade, kilit ekranı ve 6/12/24s arşiv',
  'ULCPlayer/Data/PlayerPersistence.swift': 'UserDefaults JSON kalıcı saklama ve klasör yer imi',
  'ULCPlayer/Views/MainTabView.swift': 'Üst bar, görünüm geçişi, 4 sekme ve kaydırılabilir mini oynatıcı',
  'ULCPlayer/Views/FolderTabView.swift': 'Sade klasör başlığı, Tümünü Seç ve çoklu seçim işlemleri',
  'ULCPlayer/Views/PlaylistsTabView.swift': 'Çalma listeleri, Sıra ve 6/12/24 saatlik Çalma Arşivi',
  'ULCPlayer/Views/FilesTabView.swift': 'Klasör tarayıcısı ve çoklu seçimle sıraya/listeye ekleme',
  'ULCPlayer/Views/YouTubeTabView.swift': 'Resmi WKWebView YouTube IFrame oynatıcı (Hata 153 önlemli)',
  'ULCPlayer/Views/Components/TrackRowView.swift': 'Sol üst * işareti, kompakt/kart satır, doğrudan Oynat ve 3 nokta menüsü',
  'ULCPlayer/Views/Components/SettingsSheetView.swift': 'Klasör, crossfade, kompakt liste, yön kilidi ve arşiv süresi ayarları',
  'ULCPlayer/Views/Components/PlaylistPickerSheet.swift': 'Mevcut listeye ekleme veya yeni liste oluşturma penceresi',
  'ULCPlayer/Views/Components/FolderPicker.swift': 'iOS Dosyalar klasör seçici (UIDocumentPickerViewController)',
  'ULCPlayer/Views/Components/CrossfadeCurveView.swift': 'SwiftUI Canvas crossfade geçiş eğrisi',
  'ULCPlayerTests/CrossfadePlannerTests.swift': 'Crossfade ve Çalma Arşivi XCTest birim testleri',
  '.github/workflows/ios-ci.yml': 'macOS üzerinde Free/Pro derleme ve test workflow’u',
};

const BINARY_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.ico']);

export interface IosBinaryFile {
  path: string;
  absPath: string;
}

function isBinaryFile(filePath: string): boolean {
  return BINARY_EXTENSIONS.has(path.extname(filePath).toLowerCase());
}

function detectLanguage(filePath: string): string {
  if (filePath.endsWith('.swift')) return 'swift';
  if (filePath.endsWith('.plist') || filePath.endsWith('.xml')) return 'xml';
  if (filePath.endsWith('.yml') || filePath.endsWith('.yaml')) return 'yaml';
  if (filePath.endsWith('.json')) return 'json';
  if (filePath.endsWith('.md')) return 'markdown';
  if (filePath.endsWith('.xcconfig')) return 'properties';
  return 'text';
}

function collectFiles(
  rootDir: string,
  currentDir: string,
  prefix: string,
  textFiles: IosProjectFile[],
  binaryFiles: IosBinaryFile[]
): void {
  if (!fs.existsSync(currentDir)) return;
  const resolvedRoot = path.resolve(rootDir);
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });

  for (const entry of entries) {
    const absPath = path.resolve(currentDir, entry.name);
    if (!absPath.startsWith(resolvedRoot + path.sep)) continue;
    const relPath = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      collectFiles(rootDir, absPath, relPath, textFiles, binaryFiles);
    } else if (entry.isFile()) {
      if (isBinaryFile(relPath)) {
        binaryFiles.push({ path: relPath, absPath });
      } else {
        textFiles.push({
          path: relPath,
          language: detectLanguage(relPath),
          description: DESCRIPTION_MAP[relPath] || 'iOS proje dosyası',
          content: fs.readFileSync(absPath, 'utf-8'),
        });
      }
    }
  }
}

function loadIosProjectFiles(): {
  textFiles: IosProjectFile[];
  binaryFiles: IosBinaryFile[];
} {
  const iosRoot = path.resolve(process.cwd(), 'ios');
  const workflowPath = path.resolve(process.cwd(), '.github/workflows/ios-ci.yml');
  const textFiles: IosProjectFile[] = [];
  const binaryFiles: IosBinaryFile[] = [];

  collectFiles(iosRoot, iosRoot, '', textFiles, binaryFiles);

  if (fs.existsSync(workflowPath)) {
    const relPath = '.github/workflows/ios-ci.yml';
    textFiles.push({
      path: relPath,
      language: 'yaml',
      description: DESCRIPTION_MAP[relPath] || 'GitHub Actions iOS workflow',
      content: fs.readFileSync(workflowPath, 'utf-8'),
    });
  }

  textFiles.sort((a, b) => {
    if (a.path === 'README.md') return -1;
    if (b.path === 'README.md') return 1;
    return a.path.localeCompare(b.path);
  });

  binaryFiles.sort((a, b) => a.path.localeCompare(b.path));

  return { textFiles, binaryFiles };
}

const loaded = loadIosProjectFiles();
export const IOS_PROJECT_FILES: IosProjectFile[] = loaded.textFiles;
export const IOS_BINARY_FILES: IosBinaryFile[] = loaded.binaryFiles;
