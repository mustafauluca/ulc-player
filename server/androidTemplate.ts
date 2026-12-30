export interface AndroidProjectFile {
  path: string;
  language: string;
  description: string;
  content: string;
}

export const ANDROID_PROJECT_FILES: AndroidProjectFile[] = [
  {
    path: 'README.md',
    language: 'markdown',
    description: 'Kurulum, flavor yapısı, API anahtar güvenliği ve uyumluluk belgeleri',
    content: `# ULC Player (Android · Kotlin + Jetpack Compose)

Geliştirici: **Mustafa ULUCA** · [ulcbilisim.com.tr](https://ulcbilisim.com.tr)

## Özellikler
- **Material 3 Koyu Tema**: Zemin \`#0E1116\`, kart \`#1A1F29\`, birincil vurgu \`#FFB020\`, ikincil vurgu \`#4CC9F0\`, metin \`#F2F4F8\`, ikincil metin \`#9AA3B2\`.
- **Tipografi & Erişilebilirlik**: Başlıklar *Space Grotesk*, gövde *Inter*, tüm dokunma alanları en az \`48dp\`.
- **4 Sekmeli Mimari**: \`Klasör\`, \`Listeler\`, \`Dosyalar\`, \`YouTube\` ve sağ üstte \`Ayarlar\`.
- **Sabit Mini Player**: Şarkı adı, önceki / oynat-duraklat / sonraki, ilerleme ve iki şarkının canlı crossfade eğrisi.
- **Media3 Çalma Motoru**: İki \`ExoPlayer\` örneği ile gerçek crossfade, \`MediaSessionService\` ile ekran kapalıyken/uykuda kesintisiz çalma, bildirim & kilit ekranı kontrolleri, kulaklık çıkınca duraklatma ve ses odağı yönetimi.
- **Akıllı Geçiş (Smart Crossfade)**: BPM eşleştirme (öncelikli), fade-out öncesi geçiş, sessiz baş/son kısımları atlama; mümkün değilse normal crossfade'e güvenli dönüş.
- **Cihaz İçi BPM Analizi**: Arka planda WorkManager / Coroutine ile hesaplanır ve Room veritabanında saklanır.
- **Depolama Erişimi**: Yalnızca \`MediaStore\` ve Storage Access Framework (SAF). \`MANAGE_EXTERNAL_STORAGE\` **istenmez**.
- **YouTube Uyumluluğu**: Arama yalnızca YouTube Data API v3, oynatma yalnızca resmi YouTube IFrame oynatıcısı (ekran açıkken). İndirme, MP3 dönüştürme, \`.ulp\` ses çıkarma ve arka plan YouTube oynatma **yoktur**.
- **Sürümler (Product Flavors)**:
  - \`free\`: AdMob geçiş reklamı yalnızca ilk açılışta **bir kez** gösterilir (DataStore ile saklanır). AB kullanıcıları için UMP izin formu ve yaş doğrulamasına göre içerik derecelendirmesi uygulanır. Geliştirmede yalnızca Google test kimlikleri kullanılır.
  - \`pro\`: Reklam ve UMP SDK'ları derlemeye **hiç dahil edilmez**.

## API Anahtarı Yapılandırması
API anahtarları kaynak koduna yazılmaz. Proje kökündeki \`local.properties\` dosyasına ekleyin (veya CI/CD için GitHub Secrets kullanın):

\`\`\`properties
YOUTUBE_API_KEY=your_youtube_data_api_v3_key
ADMOB_APP_ID=ca-app-pub-3940256099942544~3347511713
ULC_PORTAL_BASE_URL=https://ulcbilisim.com.tr/ulcplayer/
ULC_ADS_CONFIG_URL=https://ulcbilisim.com.tr/ads/
\`\`\`

## Birim Testleri
\`\`\`bash
./gradlew testFreeDebugUnitTest testProDebugUnitTest
\`\`\`
\`BpmAnalyzerTest\` ve \`CrossfadePlannerTest\` otomatik BPM algılama ve Smart/Normal crossfade karar mantığını doğrular.

## GitHub Actions Otomasyonu (Push ile Çalışır)
Projede iki hazır workflow bulunur:
- \`.github/workflows/android-ci.yml\`: \`main\`, \`master\` ve \`develop\` dallarına her \`push\` / \`pull_request\` işleminde çalışır; birim testlerini çalıştırır, \`free\` ve \`pro\` debug APK dosyalarını derleyip artifact olarak yükler.
- \`.github/workflows/android-release.yml\`: \`v*\` etiketi (örn. \`v1.0.0\`) gönderildiğinde release APK/AAB derler ve GitHub Release oluşturur.

GitHub deponuzda **Settings → Secrets and variables → Actions** altına şu gizli anahtarları ekleyebilirsiniz:
- \`YOUTUBE_API_KEY\` (YouTube Data API v3 anahtarı)
- \`ADMOB_APP_ID\` (boş bırakılırsa Google test ID kullanılır)
- \`ULC_PORTAL_BASE_URL\` (varsayılan: \`https://ulcbilisim.com.tr/ulcplayer/\`)
- \`ULC_ADS_CONFIG_URL\` (varsayılan: \`https://ulcbilisim.com.tr/ads/\`)
- İsteğe bağlı imzalama: \`ANDROID_KEYSTORE_BASE64\`, \`KEYSTORE_PASSWORD\`, \`KEY_ALIAS\`, \`KEY_PASSWORD\`
`,
  },
  {
    path: 'local.properties.example',
    language: 'properties',
    description: 'Gizli anahtarlar için örnek local.properties dosyası (Git’e eklenmez)',
    content: `# Kopyalayıp local.properties olarak adlandırın
YOUTUBE_API_KEY=
ADMOB_APP_ID=ca-app-pub-3940256099942544~3347511713
ULC_PORTAL_BASE_URL=https://ulcbilisim.com.tr/ulcplayer/
ULC_ADS_CONFIG_URL=https://ulcbilisim.com.tr/ads/
`,
  },
  {
    path: 'settings.gradle.kts',
    language: 'kotlin',
    description: 'Gradle proje ayarları',
    content: `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "ULCPlayer"
include(":app")
`,
  },
  {
    path: 'gradle/libs.versions.toml',
    language: 'toml',
    description: 'Sürüm kataloğu (Compose, Media3, Room, AdMob/UMP)',
    content: `[versions]
agp = "8.9.0"
kotlin = "2.1.20"
composeBom = "2025.03.00"
media3 = "1.6.0"
room = "2.7.0"
datastore = "1.1.4"
coroutines = "1.10.1"
work = "2.10.0"
junit = "4.13.2"
admob = "24.2.0"
ump = "3.1.0"
okhttp = "4.12.0"

[libraries]
compose-bom = { group = "androidx.compose", name = "compose-bom", version.ref = "composeBom" }
compose-material3 = { group = "androidx.compose.material3", name = "material3" }
compose-ui = { group = "androidx.compose.ui", name = "ui" }
compose-icons = { group = "androidx.compose.material", name = "material-icons-extended" }
media3-exoplayer = { group = "androidx.media3", name = "media3-exoplayer", version.ref = "media3" }
media3-session = { group = "androidx.media3", name = "media3-session", version.ref = "media3" }
room-runtime = { group = "androidx.room", name = "room-runtime", version.ref = "room" }
room-ktx = { group = "androidx.room", name = "room-ktx", version.ref = "room" }
room-compiler = { group = "androidx.room", name = "room-compiler", version.ref = "room" }
datastore-prefs = { group = "androidx.datastore", name = "datastore-preferences", version.ref = "datastore" }
work-runtime = { group = "androidx.work", name = "work-runtime-ktx", version.ref = "work" }
okhttp = { group = "com.squareup.okhttp3", name = "okhttp", version.ref = "okhttp" }
admob-sdk = { group = "com.google.android.gms", name = "play-services-ads", version.ref = "admob" }
ump-sdk = { group = "com.google.android.ump", name = "user-messaging-platform", version.ref = "ump" }
junit = { group = "junit", name = "junit", version.ref = "junit" }
`,
  },
  {
    path: 'app/build.gradle.kts',
    language: 'kotlin',
    description: 'minSdk 23, compile/targetSdk 36, free/pro flavors ve güvenli BuildConfig',
    content: `import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("com.google.devtools.ksp")
}

val localProps = Properties().apply {
    val file = rootProject.file("local.properties")
    if (file.exists()) file.inputStream().use(::load)
}

fun secretOrEmpty(key: String): String =
    (localProps.getProperty(key) ?: System.getenv(key) ?: "").replace("\\"", "")

android {
    namespace = "tr.com.ulcbilisim.ulcplayer"
    compileSdk = 36

    defaultConfig {
        applicationId = "tr.com.ulcbilisim.ulcplayer"
        minSdk = 23
        targetSdk = 36
        versionCode = 1
        versionName = "1.0.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        buildConfigField("String", "YOUTUBE_API_KEY", "\\"\${secretOrEmpty("YOUTUBE_API_KEY")}\\"")
        buildConfigField("String", "ULC_PORTAL_BASE_URL", "\\"\${secretOrEmpty("ULC_PORTAL_BASE_URL").ifBlank { "https://ulcbilisim.com.tr/ulcplayer/" }}\\"")
        buildConfigField("String", "ULC_ADS_CONFIG_URL", "\\"\${secretOrEmpty("ULC_ADS_CONFIG_URL").ifBlank { "https://ulcbilisim.com.tr/ads/" }}\\"")
        manifestPlaceholders["ADMOB_APP_ID"] =
            secretOrEmpty("ADMOB_APP_ID").ifBlank { "ca-app-pub-3940256099942544~3347511713" }
    }

    flavorDimensions += "tier"
    productFlavors {
        create("free") {
            dimension = "tier"
            applicationIdSuffix = ".free"
            buildConfigField("boolean", "ADS_ENABLED", "true")
            buildConfigField("String", "FLAVOR_NAME", "\\"free\\"")
        }
        create("pro") {
            dimension = "tier"
            applicationIdSuffix = ".pro"
            buildConfigField("boolean", "ADS_ENABLED", "false")
            buildConfigField("String", "FLAVOR_NAME", "\\"pro\\"")
        }
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation(platform(libs.compose.bom))
    implementation(libs.compose.material3)
    implementation(libs.compose.ui)
    implementation(libs.compose.icons)
    implementation(libs.media3.exoplayer)
    implementation(libs.media3.session)
    implementation(libs.room.runtime)
    implementation(libs.room.ktx)
    ksp(libs.room.compiler)
    implementation(libs.datastore.prefs)
    implementation(libs.work.runtime)
    implementation(libs.okhttp)

    // AdMob ve UMP yalnızca free sürümüne dahil edilir; pro sürümünde hiç yoktur.
    "freeImplementation"(libs.admob.sdk)
    "freeImplementation"(libs.ump.sdk)

    testImplementation(libs.junit)
}
`,
  },
  {
    path: 'app/src/main/AndroidManifest.xml',
    language: 'xml',
    description: 'İzinler ve MediaSessionService (MANAGE_EXTERNAL_STORAGE içermez)',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />
    <uses-permission android:name="android.permission.READ_MEDIA_AUDIO" />
    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />

    <application
        android:allowBackup="true"
        android:label="ULC Player"
        android:supportsRtl="true"
        android:theme="@style/Theme.ULCPlayer">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:launchMode="singleTop">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <service
            android:name=".audio.PlaybackService"
            android:exported="true"
            android:foregroundServiceType="mediaPlayback">
            <intent-filter>
                <action android:name="androidx.media3.session.MediaSessionService" />
            </intent-filter>
        </service>
    </application>
</manifest>
`,
  },
  {
    path: 'app/src/main/java/tr/com/ulcbilisim/ulcplayer/theme/UlcTheme.kt',
    language: 'kotlin',
    description: 'Material 3 koyu renk paleti ve Space Grotesk + Inter tipografi',
    content: `package tr.com.ulcbilisim.ulcplayer.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

val UlcBackground = Color(0xFF0E1116)
val UlcCard = Color(0xFF1A1F29)
val UlcAccentAmber = Color(0xFFFFB020)
val UlcAccentCyan = Color(0xFF4CC9F0)
val UlcTextPrimary = Color(0xFFF2F4F8)
val UlcTextSecondary = Color(0xFF9AA3B2)

private val UlcColorScheme = darkColorScheme(
    primary = UlcAccentAmber,
    onPrimary = UlcBackground,
    secondary = UlcAccentCyan,
    onSecondary = UlcBackground,
    background = UlcBackground,
    onBackground = UlcTextPrimary,
    surface = UlcCard,
    onSurface = UlcTextPrimary,
    onSurfaceVariant = UlcTextSecondary
)

// Space Grotesk ve Inter font dosyalarını res/font içine ekleyerek kullanın
val UlcTypography = Typography(
    headlineSmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 22.sp,
        color = UlcTextPrimary
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 16.sp,
        color = UlcTextPrimary
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 14.sp,
        color = UlcTextPrimary
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Medium,
        fontSize = 12.sp,
        color = UlcTextSecondary
    )
)

@Composable
fun UlcPlayerTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = UlcColorScheme,
        typography = UlcTypography,
        content = content
    )
}
`,
  },
  {
    path: 'app/src/main/java/tr/com/ulcbilisim/ulcplayer/audio/BpmAnalyzer.kt',
    language: 'kotlin',
    description: 'Cihaz içi enerji zarfı ve otokorelasyon tabanlı BPM & sessizlik analizcisi',
    content: `package tr.com.ulcbilisim.ulcplayer.audio

import kotlin.math.abs
import kotlin.math.max

data class TrackAudioAnalysis(
    val bpm: Int?,
    val introSilenceMs: Long,
    val outroSilenceMs: Long,
    val fadeOutStartMs: Long?
)

object BpmAnalyzer {
    /**
     * PCM mono örneklerinden enerji başlangıç zarfı (onset envelope) ve
     * 70-180 BPM aralığında otokorelasyon ile tempo tahmini yapar.
     */
    fun estimateFromMonoPcm(
        samples: FloatArray,
        sampleRate: Int,
        durationMs: Long
    ): TrackAudioAnalysis {
        if (samples.isEmpty() || sampleRate <= 0) {
            return TrackAudioAnalysis(null, 0L, 0L, null)
        }

        val frameSize = max(256, sampleRate / 50) // ~20ms
        val frameCount = samples.size / frameSize
        if (frameCount < 16) {
            return TrackAudioAnalysis(null, 0L, 0L, null)
        }

        val energy = FloatArray(frameCount)
        var peakEnergy = 0f
        for (i in 0 until frameCount) {
            var sum = 0f
            val offset = i * frameSize
            for (j in 0 until frameSize) {
                val s = samples[offset + j]
                sum += s * s
            }
            val rms = kotlin.math.sqrt(sum / frameSize)
            energy[i] = rms
            if (rms > peakEnergy) peakEnergy = rms
        }

        if (peakEnergy < 1e-4f) {
            return TrackAudioAnalysis(null, durationMs, 0L, null)
        }

        val silenceThreshold = peakEnergy * 0.06f
        val firstAudible = energy.indexOfFirst { it > silenceThreshold }.coerceAtLeast(0)
        val lastAudible = energy.indexOfLast { it > silenceThreshold }.coerceAtLeast(firstAudible)
        val msPerFrame = (frameSize * 1000.0) / sampleRate
        val introSilenceMs = (firstAudible * msPerFrame).toLong()
        val outroSilenceMs = ((frameCount - 1 - lastAudible) * msPerFrame).toLong()

        // Fade-out tespiti: son 15 saniyede tepe enerjinin %45'inin altına düzenli düşüş
        val fadeLookback = ((15000.0) / msPerFrame).toInt().coerceAtMost(lastAudible)
        var fadeOutStartMs: Long? = null
        val fadeThreshold = peakEnergy * 0.45f
        for (i in lastAudible downTo (lastAudible - fadeLookback).coerceAtLeast(firstAudible)) {
            if (energy[i] >= fadeThreshold) {
                val candidate = (i * msPerFrame).toLong()
                if (durationMs - candidate in 2000L..18000L) {
                    fadeOutStartMs = candidate
                }
                break
            }
        }

        // Onset fark sinyali
        val onset = FloatArray(frameCount)
        for (i in 1 until frameCount) {
            onset[i] = max(0f, energy[i] - energy[i - 1])
        }

        val fps = sampleRate.toDouble() / frameSize
        val minLag = ((fps * 60.0) / 180.0).toInt().coerceAtLeast(2)
        val maxLag = ((fps * 60.0) / 70.0).toInt().coerceAtMost(frameCount / 2)

        var bestLag = -1
        var bestScore = -1.0
        for (lag in minLag..maxLag) {
            var corr = 0.0
            for (i in lag until frameCount) {
                corr += onset[i] * onset[i - lag]
            }
            if (corr > bestScore) {
                bestScore = corr
                bestLag = lag
            }
        }

        val bpm = if (bestLag > 0 && bestScore > 0.0) {
            val raw = (fps * 60.0) / bestLag
            normalizeBpm(raw)
        } else {
            null
        }

        return TrackAudioAnalysis(
            bpm = bpm,
            introSilenceMs = introSilenceMs,
            outroSilenceMs = outroSilenceMs,
            fadeOutStartMs = fadeOutStartMs
        )
    }

    internal fun normalizeBpm(raw: Double): Int {
        var b = raw
        while (b < 75.0) b *= 2.0
        while (b > 175.0) b /= 2.0
        return abs(b).toInt().coerceIn(70, 180)
    }
}
`,
  },
  {
    path: 'app/src/main/java/tr/com/ulcbilisim/ulcplayer/audio/CrossfadePlanner.kt',
    language: 'kotlin',
    description: 'Smart / Normal / Off crossfade karar motoru (BPM öncelikli, fallback’li)',
    content: `package tr.com.ulcbilisim.ulcplayer.audio

import kotlin.math.abs

enum class TransitionMode { OFF, NORMAL, SMART }

data class SmartTransitionOptions(
    val matchBpmPriority: Boolean = true,
    val avoidTrackFadeOut: Boolean = true,
    val skipSilenceEdges: Boolean = true
)

data class CrossfadePlan(
    val appliedMode: TransitionMode,
    val crossfadeDurationMs: Long,
    val startTriggerMs: Long,
    val incomingStartMs: Long,
    val playbackSpeedRatio: Float,
    val usedFallbackReason: String? = null
)

object CrossfadePlanner {
    fun buildPlan(
        mode: TransitionMode,
        requestedDurationSec: Int,
        outgoingDurationMs: Long,
        outgoing: TrackAudioAnalysis?,
        incoming: TrackAudioAnalysis?,
        smartOptions: SmartTransitionOptions
    ): CrossfadePlan {
        val safeCrossfadeMs = (requestedDurationSec.coerceIn(1, 12) * 1000L)
            .coerceAtMost((outgoingDurationMs * 0.45).toLong().coerceAtLeast(500L))

        if (mode == TransitionMode.OFF) {
            return CrossfadePlan(
                appliedMode = TransitionMode.OFF,
                crossfadeDurationMs = 0L,
                startTriggerMs = outgoingDurationMs,
                incomingStartMs = 0L,
                playbackSpeedRatio = 1f
            )
        }

        val normalStart = (outgoingDurationMs - safeCrossfadeMs).coerceAtLeast(0L)
        if (mode == TransitionMode.NORMAL) {
            return CrossfadePlan(
                appliedMode = TransitionMode.NORMAL,
                crossfadeDurationMs = safeCrossfadeMs,
                startTriggerMs = normalStart,
                incomingStartMs = 0L,
                playbackSpeedRatio = 1f
            )
        }

        // Smart geçiş için yeterli analiz verisi yoksa normal crossfade'e dön
        if (outgoing == null && incoming == null) {
            return CrossfadePlan(
                appliedMode = TransitionMode.NORMAL,
                crossfadeDurationMs = safeCrossfadeMs,
                startTriggerMs = normalStart,
                incomingStartMs = 0L,
                playbackSpeedRatio = 1f,
                usedFallbackReason = "Ses analizi henüz tamamlanmadı; normal geçiş kullanıldı."
            )
        }

        var speedRatio = 1f
        var smartApplied = false

        // (a) BPM eşleştirme (öncelikli)
        if (smartOptions.matchBpmPriority && outgoing?.bpm != null && incoming?.bpm != null) {
            val diff = abs(outgoing.bpm - incoming.bpm)
            if (diff <= 14) {
                speedRatio = (incoming.bpm.toFloat() / outgoing.bpm.toFloat()).coerceIn(0.92f, 1.08f)
                smartApplied = true
            }
        }

        // (c) Sessiz baş/son kısımları atla
        val incomingStartMs = if (smartOptions.skipSilenceEdges) {
            incoming?.introSilenceMs?.coerceIn(0L, 12000L) ?: 0L
        } else {
            0L
        }

        val effectiveEndMs = if (smartOptions.skipSilenceEdges && outgoing != null) {
            (outgoingDurationMs - outgoing.outroSilenceMs).coerceAtLeast(safeCrossfadeMs)
        } else {
            outgoingDurationMs
        }

        // (b) Şarkının kendi fade-out'u başlamadan önce geçiş
        val fadeAnchor = if (smartOptions.avoidTrackFadeOut && outgoing?.fadeOutStartMs != null) {
            smartApplied = true
            outgoing.fadeOutStartMs.coerceAtMost(effectiveEndMs)
        } else {
            effectiveEndMs
        }

        val triggerMs = (fadeAnchor - safeCrossfadeMs).coerceAtLeast(0L)
        if (smartOptions.skipSilenceEdges && ((outgoing?.outroSilenceMs ?: 0L) > 250L || incomingStartMs > 250L)) {
            smartApplied = true
        }

        if (!smartApplied) {
            return CrossfadePlan(
                appliedMode = TransitionMode.NORMAL,
                crossfadeDurationMs = safeCrossfadeMs,
                startTriggerMs = normalStart,
                incomingStartMs = 0L,
                playbackSpeedRatio = 1f,
                usedFallbackReason = "Uygun BPM/fade-out eşleşmesi bulunamadı; normal geçişe dönüldü."
            )
        }

        return CrossfadePlan(
            appliedMode = TransitionMode.SMART,
            crossfadeDurationMs = safeCrossfadeMs,
            startTriggerMs = triggerMs,
            incomingStartMs = incomingStartMs,
            playbackSpeedRatio = speedRatio
        )
    }
}
`,
  },
  {
    path: 'app/src/main/java/tr/com/ulcbilisim/ulcplayer/audio/PlaybackService.kt',
    language: 'kotlin',
    description: 'Media3 MediaSessionService: arka plan oynatma, kulaklık/arama odağı',
    content: `package tr.com.ulcbilisim.ulcplayer.audio

import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService

class PlaybackService : MediaSessionService() {
    private var mediaSession: MediaSession? = null
    private lateinit var deckA: ExoPlayer
    private lateinit var deckB: ExoPlayer

    override fun onCreate() {
        super.onCreate()
        val audioAttributes = AudioAttributes.Builder()
            .setUsage(C.USAGE_MEDIA)
            .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
            .build()

        // Kulaklık çıkınca duraklat ve telefon aramalarında ses odağını yönet
        deckA = ExoPlayer.Builder(this)
            .setAudioAttributes(audioAttributes, /* handleAudioFocus = */ true)
            .setHandleAudioBecomingNoisy(true)
            .build()

        deckB = ExoPlayer.Builder(this)
            .setAudioAttributes(audioAttributes, /* handleAudioFocus = */ false)
            .setHandleAudioBecomingNoisy(true)
            .build()

        mediaSession = MediaSession.Builder(this, deckA).build()
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? = mediaSession

    override fun onDestroy() {
        mediaSession?.release()
        deckA.release()
        deckB.release()
        super.onDestroy()
    }
}
`,
  },
  {
    path: 'app/src/main/java/tr/com/ulcbilisim/ulcplayer/data/db/UlcDatabase.kt',
    language: 'kotlin',
    description: 'Room veritabanı: şarkılar, BPM analiz önbelleği, listeler ve YouTube yer imleri',
    content: `package tr.com.ulcbilisim.ulcplayer.data.db

import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.RoomDatabase
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "track_analysis")
data class TrackAnalysisEntity(
    @PrimaryKey val contentUri: String,
    val bpm: Int?,
    val introSilenceMs: Long,
    val outroSilenceMs: Long,
    val fadeOutStartMs: Long?,
    val analyzedAt: Long
)

@Entity(tableName = "playlists")
data class PlaylistEntity(
    @PrimaryKey val id: String,
    val name: String,
    val isSystemLiked: Boolean = false,
    val sortOrder: Int = 0
)

@Entity(tableName = "youtube_references")
data class YouTubeReferenceEntity(
    @PrimaryKey val videoId: String,
    val title: String,
    val channelName: String,
    val sourceUrl: String,
    val addedAt: Long
)

@Dao
interface UlcDao {
    @Query("SELECT * FROM track_analysis WHERE contentUri = :uri LIMIT 1")
    suspend fun getAnalysis(uri: String): TrackAnalysisEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAnalysis(entity: TrackAnalysisEntity)

    @Query("SELECT * FROM playlists ORDER BY isSystemLiked DESC, sortOrder ASC")
    fun observePlaylists(): Flow<List<PlaylistEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertPlaylist(entity: PlaylistEntity)

    @Query("DELETE FROM playlists WHERE id = :id AND isSystemLiked = 0")
    suspend fun deletePlaylist(id: String)

    @Query("SELECT * FROM youtube_references ORDER BY addedAt DESC")
    fun observeYouTubeReferences(): Flow<List<YouTubeReferenceEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun addYouTubeReference(entity: YouTubeReferenceEntity)
}

@Database(
    entities = [TrackAnalysisEntity::class, PlaylistEntity::class, YouTubeReferenceEntity::class],
    version = 1,
    exportSchema = false
)
abstract class UlcDatabase : RoomDatabase() {
    abstract fun ulcDao(): UlcDao
}
`,
  },
  {
    path: 'app/src/main/java/tr/com/ulcbilisim/ulcplayer/ui/youtube/YouTubeScreen.kt',
    language: 'kotlin',
    description: 'Resmi YouTube IFrame oynatıcısı (indirme/çevirme/arka plan oynatma YOK)',
    content: `package tr.com.ulcbilisim.ulcplayer.ui.youtube

import android.annotation.SuppressLint
import android.view.View
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver

/**
 * Yalnızca resmi YouTube IFrame oynatıcısını ekran açıkken çalıştırır.
 * İndirme, MP3/.ulp dönüşümü, ses ayırma ve arka plan oynatma desteklenmez.
 */
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun OfficialYouTubePlayer(videoId: String, modifier: Modifier = Modifier) {
    val safeId = remember(videoId) { videoId.replace(Regex("[^A-Za-z0-9_-]"), "") }
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current

    val webView = remember {
        WebView(context).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            keepScreenOn = true
            webChromeClient = WebChromeClient()
            webViewClient = WebViewClient()
        }
    }

    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_PAUSE || event == Lifecycle.Event.ON_STOP) {
                webView.onPause()
                webView.evaluateJavascript("if (window.player && player.pauseVideo) player.pauseVideo();", null)
            } else if (event == Lifecycle.Event.ON_RESUME) {
                webView.onResume()
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
            webView.destroy()
        }
    }

    AndroidView(
        factory = { webView },
        update = { view ->
            view.visibility = if (safeId.isBlank()) View.GONE else View.VISIBLE
            if (safeId.isNotBlank()) {
                val embedUrl = "https://www.youtube-nocookie.com/embed/$safeId?enablejsapi=1&playsinline=1&rel=0"
                view.loadUrl(embedUrl)
            }
        },
        modifier = modifier
            .fillMaxWidth()
            .height(220.dp)
    )
}
`,
  },
  {
    path: 'app/src/free/java/tr/com/ulcbilisim/ulcplayer/ads/AdManager.kt',
    language: 'kotlin',
    description: 'FREE sürüm: İlk açılışta tek seferlik AdMob test geçiş reklamı + UMP + yaş doğrulaması',
    content: `package tr.com.ulcbilisim.ulcplayer.ads

import android.app.Activity
import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.preferencesDataStore
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.LoadAdError
import com.google.android.gms.ads.MobileAds
import com.google.android.gms.ads.RequestConfiguration
import com.google.android.gms.ads.interstitial.InterstitialAd
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback
import com.google.android.ump.ConsentRequestParameters
import com.google.android.ump.UserMessagingPlatform
import kotlinx.coroutines.flow.first

private val Context.adPrefs by preferencesDataStore("ulc_ads_prefs")

class AdManager(private val context: Context) {
    private val firstLaunchShownKey = booleanPreferencesKey("first_launch_interstitial_shown")

    // Google resmi test geçiş reklamı kimliği (canlı kimlik ulcbilisim.com.tr/ads/ üzerinden okunur)
    private val testInterstitialId = "ca-app-pub-3940256099942544/1033173712"

    suspend fun requestConsentAndMaybeShowOnce(activity: Activity, isUnder18: Boolean) {
        val alreadyShown = context.adPrefs.data.first()[firstLaunchShownKey] ?: false
        if (alreadyShown) return

        val rating = if (isUnder18) {
            RequestConfiguration.MAX_AD_CONTENT_RATING_G
        } else {
            RequestConfiguration.MAX_AD_CONTENT_RATING_PG
        }
        MobileAds.setRequestConfiguration(
            RequestConfiguration.Builder()
                .setMaxAdContentRating(rating)
                .setTagForUnderAgeOfConsent(
                    if (isUnder18) RequestConfiguration.TAG_FOR_UNDER_AGE_OF_CONSENT_TRUE
                    else RequestConfiguration.TAG_FOR_UNDER_AGE_OF_CONSENT_FALSE
                )
                .build()
        )

        val consentInfo = UserMessagingPlatform.getConsentInformation(activity)
        val params = ConsentRequestParameters.Builder().build()
        consentInfo.requestConsentInfoUpdate(
            activity,
            params,
            {
                UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity) {
                    if (consentInfo.canRequestAds()) {
                        MobileAds.initialize(activity) {}
                        loadAndShowOnce(activity)
                    }
                }
            },
            { /* UMP hatasında sessizce geç, kullanıcı deneyimini bozma */ }
        )
    }

    private fun loadAndShowOnce(activity: Activity) {
        InterstitialAd.load(
            activity,
            testInterstitialId,
            AdRequest.Builder().build(),
            object : InterstitialAdLoadCallback() {
                override fun onAdLoaded(ad: InterstitialAd) {
                    ad.show(activity)
                    kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.Dispatchers.IO).launch {
                        context.adPrefs.edit { it[firstLaunchShownKey] = true }
                    }
                }
                override fun onAdFailedToLoad(error: LoadAdError) = Unit
            }
        )
    }
}
`,
  },
  {
    path: 'app/src/pro/java/tr/com/ulcbilisim/ulcplayer/ads/AdManager.kt',
    language: 'kotlin',
    description: 'PRO sürüm: Reklam ve UMP SDK’sı olmadan boş implementasyon',
    content: `package tr.com.ulcbilisim.ulcplayer.ads

import android.app.Activity
import android.content.Context

/** PRO sürümde AdMob ve UMP SDK'ları Gradle bağımlılığına hiç dahil edilmez. */
class AdManager(@Suppress("UNUSED_PARAMETER") context: Context) {
    suspend fun requestConsentAndMaybeShowOnce(
        @Suppress("UNUSED_PARAMETER") activity: Activity,
        @Suppress("UNUSED_PARAMETER") isUnder18: Boolean
    ) = Unit
}
`,
  },
  {
    path: 'app/src/test/java/tr/com/ulcbilisim/ulcplayer/CrossfadePlannerTest.kt',
    language: 'kotlin',
    description: 'Smart / Normal / Off crossfade birim testleri',
    content: `package tr.com.ulcbilisim.ulcplayer

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import tr.com.ulcbilisim.ulcplayer.audio.CrossfadePlanner
import tr.com.ulcbilisim.ulcplayer.audio.SmartTransitionOptions
import tr.com.ulcbilisim.ulcplayer.audio.TrackAudioAnalysis
import tr.com.ulcbilisim.ulcplayer.audio.TransitionMode

class CrossfadePlannerTest {
    @Test
    fun smartFallsBackToNormalWhenAnalysisMissing() {
        val plan = CrossfadePlanner.buildPlan(
            mode = TransitionMode.SMART,
            requestedDurationSec = 6,
            outgoingDurationMs = 180_000L,
            outgoing = null,
            incoming = null,
            smartOptions = SmartTransitionOptions()
        )
        assertEquals(TransitionMode.NORMAL, plan.appliedMode)
        assertNotNull(plan.usedFallbackReason)
        assertEquals(174_000L, plan.startTriggerMs)
    }

    @Test
    fun smartMatchesBpmAndSkipsSilence() {
        val outgoing = TrackAudioAnalysis(bpm = 120, introSilenceMs = 0, outroSilenceMs = 2000, fadeOutStartMs = 170_000)
        val incoming = TrackAudioAnalysis(bpm = 124, introSilenceMs = 1500, outroSilenceMs = 0, fadeOutStartMs = null)
        val plan = CrossfadePlanner.buildPlan(
            mode = TransitionMode.SMART,
            requestedDurationSec = 8,
            outgoingDurationMs = 180_000L,
            outgoing = outgoing,
            incoming = incoming,
            smartOptions = SmartTransitionOptions(true, true, true)
        )
        assertEquals(TransitionMode.SMART, plan.appliedMode)
        assertEquals(1500L, plan.incomingStartMs)
        assertEquals(162_000L, plan.startTriggerMs)
        assertTrue(plan.playbackSpeedRatio > 1.0f)
    }

    @Test
    fun offModeReturnsZeroCrossfade() {
        val plan = CrossfadePlanner.buildPlan(
            mode = TransitionMode.OFF,
            requestedDurationSec = 5,
            outgoingDurationMs = 200_000L,
            outgoing = null,
            incoming = null,
            smartOptions = SmartTransitionOptions()
        )
        assertEquals(0L, plan.crossfadeDurationMs)
        assertEquals(200_000L, plan.startTriggerMs)
    }
}
`,
  },
  {
    path: 'app/src/test/java/tr/com/ulcbilisim/ulcplayer/BpmAnalyzerTest.kt',
    language: 'kotlin',
    description: 'Otokorelasyon tabanlı BPM algılama birim testi',
    content: `package tr.com.ulcbilisim.ulcplayer

import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import tr.com.ulcbilisim.ulcplayer.audio.BpmAnalyzer
import kotlin.math.abs

class BpmAnalyzerTest {
    @Test
    fun detectsApproximate120BpmPulseTrain() {
        val sampleRate = 8000
        val seconds = 12
        val samples = FloatArray(sampleRate * seconds)
        val beatInterval = sampleRate / 2 // 120 BPM = 2 beats/sec

        for (i in samples.indices) {
            val posInBeat = i % beatInterval
            samples[i] = if (posInBeat < 320) {
                (1f - posInBeat / 320f) * 0.9f
            } else {
                0f
            }
        }

        val result = BpmAnalyzer.estimateFromMonoPcm(samples, sampleRate, seconds * 1000L)
        assertNotNull(result.bpm)
        assertTrue("Expected ~120 BPM, got \${result.bpm}", abs(result.bpm!! - 120) <= 4)
    }
}
`,
  },
  {
    path: '.github/workflows/android-ci.yml',
    language: 'yaml',
    description: 'Push/PR sonrası otomatik test ve free/pro debug APK derleme workflow’u',
    content: `name: Android CI (Free & Pro)

on:
  push:
    branches:
      - main
      - master
      - develop
  pull_request:
    branches:
      - main
      - master
  workflow_dispatch:

permissions:
  contents: read

concurrency:
  group: \${{ github.workflow }}-\${{ github.ref }}
  cancel-in-progress: true

jobs:
  test-and-build:
    name: Birim Testleri ve Debug APK Derlemesi
    runs-on: ubuntu-latest

    steps:
      - name: Depoyu İndir
        uses: actions/checkout@v4

      - name: JDK 17 Kur
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: "17"

      - name: Gradle Kur ve Önbellekle
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: "8.11.1"

      - name: Gizli Anahtarlarla local.properties Oluştur
        env:
          YOUTUBE_API_KEY: \${{ secrets.YOUTUBE_API_KEY }}
          ADMOB_APP_ID: \${{ secrets.ADMOB_APP_ID }}
          ULC_PORTAL_BASE_URL: \${{ secrets.ULC_PORTAL_BASE_URL }}
          ULC_ADS_CONFIG_URL: \${{ secrets.ULC_ADS_CONFIG_URL }}
        run: |
          {
            echo "YOUTUBE_API_KEY=\${YOUTUBE_API_KEY}"
            echo "ADMOB_APP_ID=\${ADMOB_APP_ID:-ca-app-pub-3940256099942544~3347511713}"
            echo "ULC_PORTAL_BASE_URL=\${ULC_PORTAL_BASE_URL:-https://ulcbilisim.com.tr/ulcplayer/}"
            echo "ULC_ADS_CONFIG_URL=\${ULC_ADS_CONFIG_URL:-https://ulcbilisim.com.tr/ads/}"
          } > local.properties

      - name: BPM ve Crossfade Birim Testlerini Çalıştır
        run: gradle testFreeDebugUnitTest testProDebugUnitTest

      - name: Free ve Pro Debug APK Derle
        run: gradle assembleFreeDebug assembleProDebug

      - name: Free Debug APK Yükle
        uses: actions/upload-artifact@v4
        with:
          name: ulc-player-free-debug-apk
          path: app/build/outputs/apk/free/debug/*.apk
          if-no-files-found: warn
          retention-days: 14

      - name: Pro Debug APK Yükle
        uses: actions/upload-artifact@v4
        with:
          name: ulc-player-pro-debug-apk
          path: app/build/outputs/apk/pro/debug/*.apk
          if-no-files-found: warn
          retention-days: 14
`,
  },
  {
    path: '.github/workflows/android-release.yml',
    language: 'yaml',
    description: 'v* etiketi push edildiğinde otomatik sürüm APK/AAB ve GitHub Release workflow’u',
    content: `name: Android Release (Free & Pro)

on:
  push:
    tags:
      - "v*"
  workflow_dispatch:

permissions:
  contents: write

jobs:
  release:
    name: Sürüm Derlemesi ve GitHub Release
    runs-on: ubuntu-latest

    steps:
      - name: Depoyu İndir
        uses: actions/checkout@v4

      - name: JDK 17 Kur
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: "17"

      - name: Gradle Kur ve Önbellekle
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: "8.11.1"

      - name: Gizli Anahtarlarla local.properties Oluştur
        env:
          YOUTUBE_API_KEY: \${{ secrets.YOUTUBE_API_KEY }}
          ADMOB_APP_ID: \${{ secrets.ADMOB_APP_ID }}
          ULC_PORTAL_BASE_URL: \${{ secrets.ULC_PORTAL_BASE_URL }}
          ULC_ADS_CONFIG_URL: \${{ secrets.ULC_ADS_CONFIG_URL }}
        run: |
          {
            echo "YOUTUBE_API_KEY=\${YOUTUBE_API_KEY}"
            echo "ADMOB_APP_ID=\${ADMOB_APP_ID:-ca-app-pub-3940256099942544~3347511713}"
            echo "ULC_PORTAL_BASE_URL=\${ULC_PORTAL_BASE_URL:-https://ulcbilisim.com.tr/ulcplayer/}"
            echo "ULC_ADS_CONFIG_URL=\${ULC_ADS_CONFIG_URL:-https://ulcbilisim.com.tr/ads/}"
          } > local.properties

      - name: İsteğe Bağlı İmzalama Anahtarını Çöz
        env:
          ANDROID_KEYSTORE_BASE64: \${{ secrets.ANDROID_KEYSTORE_BASE64 }}
        run: |
          if [ -n "$ANDROID_KEYSTORE_BASE64" ]; then
            echo "$ANDROID_KEYSTORE_BASE64" | base64 -d > app/ulc-release.jks
            echo "Keystore dosyası çözümlendi."
          else
            echo "Keystore tanımlı değil; imzasız release derlenecek."
          fi

      - name: Testleri Çalıştır ve Release Derle
        env:
          KEYSTORE_PASSWORD: \${{ secrets.KEYSTORE_PASSWORD }}
          KEY_ALIAS: \${{ secrets.KEY_ALIAS }}
          KEY_PASSWORD: \${{ secrets.KEY_PASSWORD }}
        run: |
          gradle testFreeDebugUnitTest testProDebugUnitTest
          gradle assembleFreeRelease assembleProRelease bundleFreeRelease bundleProRelease

      - name: Release Dosyalarını GitHub Release’e Ekle
        if: startsWith(github.ref, 'refs/tags/')
        uses: softprops/action-gh-release@v2
        with:
          files: |
            app/build/outputs/apk/free/release/*.apk
            app/build/outputs/apk/pro/release/*.apk
            app/build/outputs/bundle/freeRelease/*.aab
            app/build/outputs/bundle/proRelease/*.aab
          generate_release_notes: true
`,
  },
];

