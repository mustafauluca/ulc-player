import SwiftUI
import WebKit

struct YouTubeTabView: View {
    let isTabActive: Bool

    @State private var input = ""
    @State private var activeVideoId = ""

    var body: some View {
        VStack(spacing: 12) {
            HStack(spacing: 8) {
                TextField("YouTube video linki veya kimliği...", text: $input)
                    .textFieldStyle(.plain)
                    .font(.system(size: 14))
                    .foregroundColor(UlcTheme.textPrimary)
                    .padding(.horizontal, 12)
                    .frame(height: 44)
                    .background(
                        RoundedRectangle(cornerRadius: 10, style: .continuous)
                            .fill(UlcTheme.card)
                    )
                    .autocapitalization(.none)
                    .disableAutocorrection(true)

                Button {
                    if let parsed = UlcFormatters.extractYouTubeId(input) {
                        activeVideoId = parsed
                    }
                } label: {
                    Text("Aç")
                        .font(.system(size: 14, weight: .semibold))
                        .foregroundColor(UlcTheme.background)
                        .padding(.horizontal, 18)
                        .frame(height: 44)
                        .background(
                            RoundedRectangle(cornerRadius: 10, style: .continuous)
                                .fill(AppBrand.accentPrimary)
                        )
                }
                .buttonStyle(.plain)
            }

            if !activeVideoId.isEmpty {
                YouTubeIframeWebView(videoId: activeVideoId, isActive: isTabActive)
                    .frame(height: 240)
                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                    .overlay(
                        RoundedRectangle(cornerRadius: 14, style: .continuous)
                            .stroke(UlcTheme.border, lineWidth: 1)
                    )
            } else {
                VStack(spacing: 8) {
                    Image(systemName: "play.rectangle.fill")
                        .font(.system(size: 30))
                        .foregroundColor(AppBrand.accentPrimary)
                    Text("Resmi YouTube IFrame Oynatıcı")
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundColor(UlcTheme.textPrimary)
                    Text("İndirme veya dönüştürme yapılmaz. Video yalnızca bu sekme açıkken resmi oynatıcıda oynatılır.")
                        .font(.system(size: 12))
                        .foregroundColor(UlcTheme.textSecondary)
                        .multilineTextAlignment(.center)
                }
                .frame(maxWidth: .infinity)
                .padding(24)
                .background(
                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                        .fill(UlcTheme.card)
                )
            }

            Spacer()
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 8)
    }
}

private struct YouTubeIframeWebView: UIViewRepresentable {
    let videoId: String
    let isActive: Bool

    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        let webView = WKWebView(frame: .zero, configuration: config)
        webView.backgroundColor = UIColor(red: 0.055, green: 0.067, blue: 0.086, alpha: 1)
        webView.isOpaque = false
        webView.scrollView.isScrollEnabled = false
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {
        let safeId = videoId.filter { $0.isLetter || $0.isNumber || $0 == "_" || $0 == "-" }
        guard !safeId.isEmpty else { return }

        if context.coordinator.lastLoadedId != safeId {
            context.coordinator.lastLoadedId = safeId
            let originHost = "https://\(AppBrand.bundleId)"
            let html = """
            <!DOCTYPE html>
            <html>
            <head>
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
              <meta name="referrer" content="strict-origin-when-cross-origin">
              <style>
                html, body { margin:0; padding:0; width:100%; height:100%; background:#0E1116; overflow:hidden; }
                iframe { width:100%; height:100%; border:0; }
              </style>
            </head>
            <body>
              <iframe id="ytplayer"
                src="https://www.youtube.com/embed/\(safeId)?playsinline=1&rel=0&enablejsapi=1&origin=\(originHost)"
                referrerpolicy="strict-origin-when-cross-origin"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowfullscreen></iframe>
            </body>
            </html>
            """
            webView.loadHTMLString(html, baseURL: URL(string: originHost))
        }

        if !isActive {
            let pauseJS = """
            var frame = document.getElementById('ytplayer');
            if (frame && frame.contentWindow) {
              frame.contentWindow.postMessage('{"event":"command","func":"pauseVideo","args":""}', '*');
            }
            """
            webView.evaluateJavaScript(pauseJS, completionHandler: nil)
        }
    }

    final class Coordinator {
        var lastLoadedId: String = ""
    }
}
