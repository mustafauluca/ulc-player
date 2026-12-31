import Foundation

enum PlaylistStore {
    static let likedID = "liked"

    static func defaultPlaylists() -> [UserPlaylist] {
        [UserPlaylist(id: likedID, name: "Beğenilenler", isSystemLiked: true, tracks: [])]
    }

    static func ensureLiked(_ playlists: [UserPlaylist]) -> [UserPlaylist] {
        if playlists.contains(where: { $0.id == likedID }) {
            return playlists
        }
        return defaultPlaylists() + playlists
    }
}

enum HistoryStore {
    static let maxRetentionMs: Double = 24.0 * 3_600_000.0

    static func pruneTo24h(
        _ entries: [HistoryEntry],
        nowMs: Double = Date().timeIntervalSince1970 * 1000.0
    ) -> [HistoryEntry] {
        var seen = Set<String>()
        return entries
            .filter { nowMs - $0.playedAtMs <= maxRetentionMs }
            .sorted { $0.playedAtMs > $1.playedAtMs }
            .filter { entry in
                if seen.contains(entry.track.id) { return false }
                seen.insert(entry.track.id)
                return true
            }
    }

    static func filterByHours(
        _ entries: [HistoryEntry],
        hours: Int,
        nowMs: Double = Date().timeIntervalSince1970 * 1000.0
    ) -> [HistoryEntry] {
        let clamped = min(max(hours, 1), 24)
        let windowMs = Double(clamped) * 3_600_000.0
        return entries
            .filter {
                let delta = nowMs - $0.playedAtMs
                return delta >= 0 && delta <= windowMs
            }
            .sorted { $0.playedAtMs > $1.playedAtMs }
    }
}

final class PlayerPersistence {
    static let shared = PlayerPersistence()

    private let defaults = UserDefaults.standard
    private let encoder = JSONEncoder()
    private let decoder = JSONDecoder()

    private enum Keys {
        static let settings = "ulc_ios_settings_v1"
        static let playlists = "ulc_ios_playlists_v1"
        static let history = "ulc_ios_history_v1"
        static let folderBookmark = "ulc_ios_folder_bookmark_v1"
        static let rotationLocked = "ulc_ios_rotation_locked_v1"
    }

    func loadSettings() -> PlayerSettings {
        guard let data = defaults.data(forKey: Keys.settings),
              let decoded = try? decoder.decode(PlayerSettings.self, from: data) else {
            return PlayerSettings()
        }
        return decoded
    }

    func saveSettings(_ settings: PlayerSettings) {
        defaults.set(settings.rotationLocked, forKey: Keys.rotationLocked)
        if let data = try? encoder.encode(settings) {
            defaults.set(data, forKey: Keys.settings)
        }
    }

    func loadRotationLockedSync() -> Bool {
        if defaults.object(forKey: Keys.rotationLocked) == nil {
            return true
        }
        return defaults.bool(forKey: Keys.rotationLocked)
    }

    func saveRotationLockedSync(_ locked: Bool) {
        defaults.set(locked, forKey: Keys.rotationLocked)
    }

    func loadPlaylists() -> [UserPlaylist] {
        guard let data = defaults.data(forKey: Keys.playlists),
              let decoded = try? decoder.decode([UserPlaylist].self, from: data) else {
            return PlaylistStore.defaultPlaylists()
        }
        return PlaylistStore.ensureLiked(decoded)
    }

    func savePlaylists(_ playlists: [UserPlaylist]) {
        if let data = try? encoder.encode(PlaylistStore.ensureLiked(playlists)) {
            defaults.set(data, forKey: Keys.playlists)
        }
    }

    func loadHistory() -> [HistoryEntry] {
        guard let data = defaults.data(forKey: Keys.history),
              let decoded = try? decoder.decode([HistoryEntry].self, from: data) else {
            return []
        }
        return HistoryStore.pruneTo24h(decoded)
    }

    func saveHistory(_ entries: [HistoryEntry]) {
        let pruned = HistoryStore.pruneTo24h(entries)
        if let data = try? encoder.encode(pruned) {
            defaults.set(data, forKey: Keys.history)
        }
    }

    func saveFolderBookmark(for url: URL) throws {
        let data = try url.bookmarkData(
            options: [],
            includingResourceValuesForKeys: nil,
            relativeTo: nil
        )
        defaults.set(data, forKey: Keys.folderBookmark)
    }

    func resolveFolderBookmark() -> URL? {
        guard let data = defaults.data(forKey: Keys.folderBookmark) else { return nil }
        var isStale = false
        guard let url = try? URL(
            resolvingBookmarkData: data,
            options: [],
            relativeTo: nil,
            bookmarkDataIsStale: &isStale
        ) else {
            return nil
        }
        if isStale {
            try? saveFolderBookmark(for: url)
        }
        return url
    }

    func clearFolderBookmark() {
        defaults.removeObject(forKey: Keys.folderBookmark)
    }
}
