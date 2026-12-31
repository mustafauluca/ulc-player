# ULC Player (iOS — Swift + SwiftUI)

Mustafa ULUCA · `ulcbilisim.com.tr`

iOS 16+ için yerel **Swift + SwiftUI + AVFoundation** tabanlı **ULC Player** (Free ve Pro) projesidir. Android sürümündeki tüm temel deneyimi yerel iOS mimarisiyle birebir sunar.

## Özellikler

- **Free & Pro sürümleri:**
  - `ULCPlayer` (`tr.com.ulcbilisim.ulcplayer`) — Amber `#FFB020` / Cyan `#4CC9F0`
  - `ULCPlayerPro` (`tr.com.ulcbilisim.ulcplayer.pro`) — Zümrüt `#10B981` / Altın `#FACC15` + sol üst `PRO` rozeti
- **Çift Oynatıcı (Dual `AVAudioPlayer`) & Crossfade:** Smart / Normal / Kapalı geçiş modları, 1–12 sn ayarlanabilir eşit-güç (equal-power) geçiş eğrisi.
- **Kilit Ekranı & Arka Plan Çalma:** `AVAudioSession (.playback)`, `MPNowPlayingInfoCenter` ve `MPRemoteCommandCenter` entegrasyonu.
- **Yön Kilidi & Kesintisiz Çalma:** Varsayılan olarak dikey (`portrait`) kilitli açılır; Ayarlar'dan **Ekran yönünü kilitle (Dikey)** kapatılsa dahi döndürme sırasında müzik durmaz.
- **İlerleme Çubuğu (Seek Slider):** Şarkı çalarken ileri-geri sarılabilir progress bar.
- **Kompakt Liste / Kart Görünümü:** Üst bar ve Ayarlar'dan değiştirilebilir; kompakt modda şarkı adı, süre, sağda doğrudan **Oynat** ve dikey **üç nokta** menüsü (`Hemen Çal`, `Sıraya Al`, `Sıradaki Yap`, `Listeye Ekle`, `Seç`).
- **Çalma Arşivi (`*` İşareti):** 6 / 12 / 24 saat (Ayarlar'dan seçilebilir, varsayılan 6 saat) içinde çalınmış şarkıların sol üst köşesinde `*` işareti ve Listeler sekmesinde **Çalma Arşivi** görünümü.
- **Gerçek Dosya & Klasör Desteği:** Dosyalar (`Files`) uygulamasından security-scoped klasör seçimi + uygulamanın `Documents` klasörüne kopyalanan `.mp3` / `.wav` dosyaları.
- **Çoklu Seçim & Çalma Listeleri:** `Tümünü Seç`, `Sıraya Ekle`, `Listeye Ekle` (mevcut liste seçimi veya yeni liste oluşturma), varsayılan `Beğenilenler` listesi.
- **Resmi YouTube IFrame Oynatıcı:** `WKWebView` + `strict-origin-when-cross-origin` + `baseURL` (Hata 153 önlemli), indirme/dönüştürme/arka plan oynatma yok.

## Mac / Xcode ile Kurulum

```bash
brew install xcodegen
cd ios
xcodegen generate
open ULCPlayer.xcodeproj
```

1. **Free** için `ULCPlayer` şemasını, **Pro** için `ULCPlayerPro` şemasını seçin.
2. Gerçek iPhone cihazına kurmak için **Signing & Capabilities** bölümünden kendi Apple Developer Team hesabınızı seçin.
3. Birim testlerini çalıştırmak için: `Cmd + U`.

## GitHub Actions (macOS CI)

`.github/workflows/ios-ci.yml` dosyası her `ios/**` push/PR işleminde `macos-latest` üzerinde:
- `xcodegen` ile projeyi üretir,
- `ULCPlayerTests` birim testlerini çalıştırır,
- İmzalanmamış **Free** ve **Pro** iOS Simulator `.app` çıktılarını derleyip artifact olarak yükler.
