import fs from 'fs';
import path from 'path';

export interface AndroidProjectFile {
  path: string;
  language: string;
  description: string;
  content: string;
}

const DESCRIPTION_MAP: Record<string, string> = {
  'README.md': 'Android proje kurulum, flavor ve güvenlik belgeleri',
  'settings.gradle.kts': 'Gradle depo ve modül ayarları',
  'build.gradle.kts': 'Kök Gradle eklenti tanımları',
  'gradle.properties': 'JVM ve AndroidX yapılandırması',
  'local.properties.example': 'API anahtarları için örnek yapılandırma',
  'gradle/libs.versions.toml': 'Compose, Media3, Room, AdMob/UMP sürüm kataloğu',
  'app/build.gradle.kts': 'minSdk 23, target/compileSdk 36 ve free/pro flavors',
  'app/src/main/AndroidManifest.xml': 'Ana izinler ve MediaSessionService',
  'app/src/free/AndroidManifest.xml': 'Free sürüme özel AdMob App ID tanımı',
  'app/src/main/res/values/strings.xml': 'Uygulama adı kaynağı',
  'app/src/main/res/values/styles.xml': 'Koyu tema stil tanımı',
  'app/src/main/res/drawable/ic_launcher_background.xml': 'Adaptive başlatıcı ikonu koyu arka planı',
  'app/src/main/res/drawable/ic_launcher_foreground.xml': 'Kulaklık, ULC ve PLAYER başlatıcı ikon vektörü',
  'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml': 'Android 8+ adaptive uygulama ikonu tanımı',
  'app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml': 'Android 8+ yuvarlak adaptive ikon tanımı',
  'app/src/pro/res/values/strings.xml': 'Pro sürüm uygulama adı (ULC Player Pro)',
  'app/src/pro/res/drawable/ic_launcher_background.xml': 'Pro sürüm zümrüt-koyu ikon arka planı',
  'app/src/pro/res/drawable/ic_launcher_foreground.xml': 'Pro sürüm zümrüt/altın kulaklık ve sol üst PRO rozeti',
  'app/src/main/java/tr/com/ulcbilisim/ulcplayer/MainActivity.kt': 'Jetpack Compose ana arayüz, izinler, dosya listeleme ve çift oynatıcı',
  'app/src/main/java/tr/com/ulcbilisim/ulcplayer/theme/UlcTheme.kt': 'ULC Player koyu renk ve tipografi teması',
  'app/src/main/java/tr/com/ulcbilisim/ulcplayer/audio/AudioScanner.kt': 'SAF ve MediaStore tabanlı .mp3 / .wav klasör tarayıcısı',
  'app/src/main/java/tr/com/ulcbilisim/ulcplayer/audio/BpmAnalyzer.kt': 'Cihaz içi BPM ve sessizlik analizcisi',
  'app/src/main/java/tr/com/ulcbilisim/ulcplayer/audio/CrossfadePlanner.kt': 'Smart / Normal / Off crossfade karar motoru',
  'app/src/main/java/tr/com/ulcbilisim/ulcplayer/audio/PlaybackService.kt': 'Media3 MediaSessionService arka plan motoru',
  'app/src/main/java/tr/com/ulcbilisim/ulcplayer/data/PlaylistStore.kt': 'Çalma listesi kalıcı saklama ve JSON dönüştürücü',
  'app/src/main/java/tr/com/ulcbilisim/ulcplayer/data/db/UlcDatabase.kt': 'Room veritabanı şeması ve DAO',
  'app/src/main/java/tr/com/ulcbilisim/ulcplayer/ui/youtube/YouTubeScreen.kt': 'Resmi YouTube IFrame oynatıcı bileşeni',
  'app/src/free/java/tr/com/ulcbilisim/ulcplayer/ads/AdManager.kt': 'Free sürüm AdMob test geçiş reklamı ve UMP',
  'app/src/pro/java/tr/com/ulcbilisim/ulcplayer/ads/AdManager.kt': 'Pro sürüm reklamsız uygulama',
  'app/src/test/java/tr/com/ulcbilisim/ulcplayer/CrossfadePlannerTest.kt': 'Crossfade mantığı JUnit testleri',
  'app/src/test/java/tr/com/ulcbilisim/ulcplayer/BpmAnalyzerTest.kt': 'BPM algılama JUnit testi',
  '.github/workflows/android-ci.yml': 'Push/PR sonrası Free ve Pro APK derleme workflow’u',
  '.github/workflows/android-release.yml': 'v* etiketinde release APK/AAB ve Release workflow’u',
};

const BINARY_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.ico', '.keystore', '.jks']);

export interface AndroidBinaryFile {
  path: string;
  absPath: string;
}

function isBinaryFile(filePath: string): boolean {
  return BINARY_EXTENSIONS.has(path.extname(filePath).toLowerCase());
}

function detectLanguage(filePath: string): string {
  if (filePath.endsWith('.kt') || filePath.endsWith('.kts')) return 'kotlin';
  if (filePath.endsWith('.xml')) return 'xml';
  if (filePath.endsWith('.yml') || filePath.endsWith('.yaml')) return 'yaml';
  if (filePath.endsWith('.toml')) return 'toml';
  if (filePath.endsWith('.md')) return 'markdown';
  if (filePath.endsWith('.properties')) return 'properties';
  return 'text';
}

function collectFiles(
  rootDir: string,
  currentDir: string,
  prefix: string,
  textFiles: AndroidProjectFile[],
  binaryFiles: AndroidBinaryFile[]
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
          description: DESCRIPTION_MAP[relPath] || 'Proje dosyası',
          content: fs.readFileSync(absPath, 'utf-8'),
        });
      }
    }
  }
}

function loadAndroidProjectFiles(): {
  textFiles: AndroidProjectFile[];
  binaryFiles: AndroidBinaryFile[];
} {
  const androidRoot = path.resolve(process.cwd(), 'android');
  const workflowDir = path.resolve(process.cwd(), '.github/workflows');
  const textFiles: AndroidProjectFile[] = [];
  const binaryFiles: AndroidBinaryFile[] = [];

  collectFiles(androidRoot, androidRoot, '', textFiles, binaryFiles);

  for (const wfName of ['android-ci.yml', 'android-release.yml']) {
    const wfPath = path.join(workflowDir, wfName);
    if (fs.existsSync(wfPath)) {
      const relPath = `.github/workflows/${wfName}`;
      textFiles.push({
        path: relPath,
        language: 'yaml',
        description: DESCRIPTION_MAP[relPath] || 'GitHub Actions workflow',
        content: fs.readFileSync(wfPath, 'utf-8'),
      });
    }
  }

  textFiles.sort((a, b) => {
    if (a.path === 'README.md') return -1;
    if (b.path === 'README.md') return 1;
    return a.path.localeCompare(b.path);
  });

  binaryFiles.sort((a, b) => a.path.localeCompare(b.path));

  return { textFiles, binaryFiles };
}

const loaded = loadAndroidProjectFiles();
export const ANDROID_PROJECT_FILES: AndroidProjectFile[] = loaded.textFiles;
export const ANDROID_BINARY_FILES: AndroidBinaryFile[] = loaded.binaryFiles;
