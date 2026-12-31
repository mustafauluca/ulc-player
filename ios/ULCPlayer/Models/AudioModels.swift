import Foundation

enum TransitionMode: String, CaseIterable, Codable, Identifiable {
    case smart = "SMART"
    case normal = "NORMAL"
    case off = "OFF"

    var id: String { rawValue }

    var displayName: String {
        switch self {
        case .smart: return "Akıllı"
        case .normal: return "Normal"
        case .off: return "Kapalı"
        }
    }
}

enum UlcTab: String, CaseIterable, Identifiable {
    case folder
    case playlists
    case files
    case youtube

    var id: String { rawValue }

    var title: String {
        switch self {
        case .folder: return "Klasör"
        case .playlists: return "Listeler"
        case .files: return "Dosyalar"
        case .youtube: return "YouTube"
        }
    }

    var systemImage: String {
        switch self {
        case .folder: return "folder.fill"
        case .playlists: return "music.note.list"
        case .files: return "folder.badge.gearshape"
        case .youtube: return "play.rectangle.fill"
        }
    }
}

struct AudioTrackItem: Identifiable, Codable, Hashable {
    let id: String
    let urlString: String
    let title: String
    let artist: String
    let folderName: String
    let fileExtension: String
    var durationSec: Double
    let sizeBytes: Int64
    let source: String

    var url: URL? {
        URL(string: urlString)
    }
}

struct AudioFolderGroup: Identifiable, Hashable {
    var id: String { folderName }
    let folderName: String
    let tracks: [AudioTrackItem]
}

struct UserPlaylist: Identifiable, Codable, Hashable {
    let id: String
    var name: String
    let isSystemLiked: Bool
    var tracks: [AudioTrackItem]
}

struct HistoryEntry: Identifiable, Codable, Hashable {
    var id: String { "\(track.id)-\(Int(playedAtMs))" }
    let track: AudioTrackItem
    let playedAtMs: Double
}

struct PlayerSettings: Codable, Equatable {
    var transitionMode: TransitionMode = .smart
    var crossfadeSec: Int = 5
    var matchBpm: Bool = true
    var avoidFadeOut: Bool = true
    var skipSilence: Bool = true
    var backgroundPlayback: Bool = true
    var compactListView: Bool = true
    var rotationLocked: Bool = true
    var historyHours: Int = 6
    var hiddenFolderNames: [String] = []
    var defaultFolderLabel: String = ""
}

enum UlcFormatters {
    static func duration(_ sec: Double) -> String {
        guard sec.isFinite, sec > 0 else { return "" }
        let total = Int(sec.rounded(.down))
        let min = total / 60
        let rem = total % 60
        return String(format: "%d:%02d", min, rem)
    }

    static func sizeMB(_ bytes: Int64) -> String {
        guard bytes > 0 else { return "" }
        let mb = Double(bytes) / (1024.0 * 1024.0)
        return String(format: "%.1f MB", mb)
    }

    static func extractYouTubeId(_ input: String) -> String? {
        let trimmed = input.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }
        let idPattern = "^[A-Za-z0-9_-]{11}$"
        if trimmed.range(of: idPattern, options: .regularExpression) != nil {
            return trimmed
        }
        guard let components = URLComponents(string: trimmed) else { return nil }
        if let v = components.queryItems?.first(where: { $0.name == "v" })?.value,
           v.range(of: idPattern, options: .regularExpression) != nil {
            return v
        }
        let last = components.url?.lastPathComponent ?? ""
        if last.range(of: idPattern, options: .regularExpression) != nil {
            return last
        }
        return nil
    }
}
