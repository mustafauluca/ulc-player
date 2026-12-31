import SwiftUI

enum AppBrand {
    #if PRO_VERSION
    static let isPro = true
    static let appName = "ULC Player Pro"
    static let accentPrimary = Color(hex: 0x10B981)
    static let accentSecondary = Color(hex: 0xFACC15)
    #else
    static let isPro = false
    static let appName = "ULC Player"
    static let accentPrimary = Color(hex: 0xFFB020)
    static let accentSecondary = Color(hex: 0x4CC9F0)
    #endif

    static var version: String {
        Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "1.0.0"
    }

    static var bundleId: String {
        Bundle.main.bundleIdentifier ?? "tr.com.ulcbilisim.ulcplayer"
    }
}

enum UlcTheme {
    static let background = Color(hex: 0x0E1116)
    static let card = Color(hex: 0x1A1F29)
    static let cardActive = Color(hex: 0x232A38)
    static let cardSelected = Color(hex: 0x263345)
    static let border = Color(hex: 0x2A3242)
    static let textPrimary = Color(hex: 0xF2F4F8)
    static let textSecondary = Color(hex: 0x9AA3B2)
}

extension Color {
    init(hex: UInt32, opacity: Double = 1.0) {
        let r = Double((hex >> 16) & 0xFF) / 255.0
        let g = Double((hex >> 8) & 0xFF) / 255.0
        let b = Double(hex & 0xFF) / 255.0
        self.init(.sRGB, red: r, green: g, blue: b, opacity: opacity)
    }
}
