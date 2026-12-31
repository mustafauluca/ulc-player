import AVFoundation
import Combine
import Foundation
import MediaPlayer

@MainActor
final class DualDeckAudioEngine: NSObject, ObservableObject, AVAudioPlayerDelegate {
    @Published var settings: PlayerSettings
    @Published var playlists: [UserPlaylist]
    @Published var playHistory: [HistoryEntry]

    @Published var selectedFolderURL: URL?
    @Published var selectedFolderTracks: [AudioTrackItem] = []
    @Published var deviceTracks: [AudioTrackItem] = []
    @Published var folderGroups: [AudioFolderGroup] = []
    @Published var isScanning: Bool = false

    @Published var playQueue: [AudioTrackItem] = []
    @Published var currentIndex: Int = -1
    @Published var currentTrack: AudioTrackItem?
    @Published var isPlaying: Bool = false
    @Published var isCrossfading: Bool = false
    @Published var positionSec: Double = 0
    @Published var durationSec: Double = 0
    @Published var progress: Double = 0
    @Published var isSeeking: Bool = false
    @Published var seekProgress: Double = 0
    @Published var toastMessage: String?

    @Published var cachedDurations: [String: Double] = [:]

    private let persistence = PlayerPersistence.shared
    private var decks: [AVAudioPlayer?] = [nil, nil]
    private var activeDeck: Int = 0
    private var scopedFolderURL: URL?
    private var pollingTask: Task<Void, Never>?
    private var crossfadeTask: Task<Void, Never>?
    private var toastTask: Task<Void, Never>?

    var recentHistoryEntries: [HistoryEntry] {
        HistoryStore.filterByHours(playHistory, hours: settings.historyHours)
    }

    var recentTrackIds: Set<String> {
        Set(recentHistoryEntries.map { $0.track.id })
    }

    var folderTabTracks: [AudioTrackItem] {
        selectedFolderTracks.isEmpty ? deviceTracks : selectedFolderTracks
    }

    var folderTabTitle: String {
        if let url = selectedFolderURL, !selectedFolderTracks.isEmpty {
            return url.lastPathComponent
        }
        if !settings.defaultFolderLabel.isEmpty && !selectedFolderTracks.isEmpty {
            return settings.defaultFolderLabel
        }
        return "Tüm Dosyalar"
    }

    override init() {
        self.settings = persistence.loadSettings()
        self.playlists = persistence.loadPlaylists()
        self.playHistory = persistence.loadHistory()
        super.init()

        configureAudioSession()
        configureRemoteCommands()
        restoreSelectedFolderAndScan()
        startPollingLoop()
    }

    deinit {
        pollingTask?.cancel()
        crossfadeTask?.cancel()
        toastTask?.cancel()
        scopedFolderURL?.stopAccessingSecurityScopedResource()
    }

    private func configureAudioSession() {
        let session = AVAudioSession.sharedInstance()
        do {
            try session.setCategory(.playback, mode: .default, options: [])
            try session.setActive(true)
        } catch {
            // Audio session activation may fail in restricted simulator setups; retry on play.
        }
    }

    private func configureRemoteCommands() {
        let center = MPRemoteCommandCenter.shared()

        center.playCommand.addTarget { [weak self] _ in
            Task { @MainActor in
                self?.resumePlayback()
            }
            return .success
        }

        center.pauseCommand.addTarget { [weak self] _ in
            Task { @MainActor in
                self?.pausePlayback()
            }
            return .success
        }

        center.togglePlayPauseCommand.addTarget { [weak self] _ in
            Task { @MainActor in
                self?.togglePlayPause()
            }
            return .success
        }

        center.nextTrackCommand.addTarget { [weak self] _ in
            Task { @MainActor in
                self?.playNext(manual: true)
            }
            return .success
        }

        center.previousTrackCommand.addTarget { [weak self] _ in
            Task { @MainActor in
                self?.playPrevious()
            }
            return .success
        }

        center.changePlaybackPositionCommand.addTarget { [weak self] event in
            guard let posEvent = event as? MPChangePlaybackPositionCommandEvent else {
                return .commandFailed
            }
            Task { @MainActor in
                self?.seek(toSeconds: posEvent.positionTime)
            }
            return .success
        }
    }

    private func updateNowPlayingInfo() {
        guard let track = currentTrack else {
            MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
            return
        }
        MPNowPlayingInfoCenter.default().nowPlayingInfo = [
            MPMediaItemPropertyTitle: track.title,
            MPMediaItemPropertyArtist: track.artist,
            MPMediaItemPropertyAlbumTitle: track.folderName,
            MPMediaItemPropertyPlaybackDuration: durationSec,
            MPNowPlayingInfoPropertyElapsedPlaybackTime: positionSec,
            MPNowPlayingInfoPropertyPlaybackRate: isPlaying ? 1.0 : 0.0
        ]
    }

    func showToast(_ text: String) {
        toastMessage = text
        toastTask?.cancel()
        toastTask = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 2_200_000_000)
            guard !Task.isCancelled else { return }
            self?.toastMessage = nil
        }
    }

    func updateSettings(_ mutate: (inout PlayerSettings) -> Void) {
        var copy = settings
        mutate(&copy)
        settings = copy
        persistence.saveSettings(copy)
    }

    func setFolderSelection(_ url: URL) {
        do {
            try persistence.saveFolderBookmark(for: url)
        } catch {
            showToast("Klasör erişim izni kaydedilemedi")
            return
        }
        activateScopedFolder(url)
        selectedFolderURL = url
        updateSettings { $0.defaultFolderLabel = url.lastPathComponent }
        Task { await scanAllLibraries() }
    }

    func clearFolderSelection() {
        scopedFolderURL?.stopAccessingSecurityScopedResource()
        scopedFolderURL = nil
        selectedFolderURL = nil
        selectedFolderTracks = []
        persistence.clearFolderBookmark()
        updateSettings { $0.defaultFolderLabel = "" }
    }

    private func activateScopedFolder(_ url: URL) {
        if scopedFolderURL != url {
            scopedFolderURL?.stopAccessingSecurityScopedResource()
            if url.startAccessingSecurityScopedResource() {
                scopedFolderURL = url
            } else {
                scopedFolderURL = nil
            }
        }
    }

    private func restoreSelectedFolderAndScan() {
        if let restored = persistence.resolveFolderBookmark() {
            activateScopedFolder(restored)
            selectedFolderURL = restored
        }
        Task { await scanAllLibraries() }
    }

    func scanAllLibraries() async {
        isScanning = true
        let hidden = Set(settings.hiddenFolderNames)

        let docsURL = AudioScanner.appDocumentsURL()
        let scannedDocs = await AudioScanner.scanFolder(
            at: docsURL,
            hiddenFolderNames: hidden,
            sourceLabel: "Documents"
        )

        var scannedFolder: [AudioTrackItem] = []
        if let folderURL = selectedFolderURL {
            scannedFolder = await AudioScanner.scanFolder(
                at: folderURL,
                hiddenFolderNames: hidden,
                sourceLabel: "Folder"
            )
        }

        selectedFolderTracks = scannedFolder
        deviceTracks = scannedDocs.isEmpty ? scannedFolder : scannedDocs
        let mergedForGroups = scannedDocs + scannedFolder.filter { f in
            !scannedDocs.contains(where: { $0.urlString == f.urlString })
        }
        folderGroups = AudioScanner.groupByFolder(mergedForGroups)
        isScanning = false
    }

    // MARK: - Playback & Dual-Deck Crossfade

    func displayDuration(for track: AudioTrackItem) -> Double {
        if track.durationSec > 0 { return track.durationSec }
        return cachedDurations[track.id] ?? 0
    }

    func cancelActiveCrossfade() {
        crossfadeTask?.cancel()
        crossfadeTask = nil
        isCrossfading = false
    }

    func playTrackAt(_ list: [AudioTrackItem], index: Int) {
        guard list.indices.contains(index) else { return }
        let track = list[index]
        guard let url = track.url else {
            showToast("Ses dosyası açılamadı")
            return
        }

        cancelActiveCrossfade()
        configureAudioSession()

        let otherIndex = 1 - activeDeck
        decks[otherIndex]?.stop()
        decks[otherIndex]?.volume = 0
        decks[otherIndex] = nil

        do {
            let player = try AVAudioPlayer(contentsOf: url)
            player.delegate = self
            player.volume = 1.0
            player.prepareToPlay()
            player.play()
            decks[activeDeck] = player

            playQueue = list
            currentIndex = index
            currentTrack = track
            isPlaying = true
            positionSec = 0
            let dur = max(player.duration, displayDuration(for: track))
            durationSec = dur
            if player.duration > 0 {
                cachedDurations[track.id] = player.duration
            }
            progress = 0
            recordPlayedTrack(track)
            updateNowPlayingInfo()
        } catch {
            showToast("Dosya oynatılamadı: \(track.title)")
        }
    }

    func togglePlayPause() {
        if currentTrack == nil {
            let list = folderTabTracks
            if !list.isEmpty {
                playTrackAt(list, index: 0)
            }
            return
        }
        if isPlaying {
            pausePlayback()
        } else {
            resumePlayback()
        }
    }

    func pausePlayback() {
        decks[activeDeck]?.pause()
        isPlaying = false
        updateNowPlayingInfo()
    }

    func resumePlayback() {
        configureAudioSession()
        if let active = decks[activeDeck] {
            active.play()
            isPlaying = true
            updateNowPlayingInfo()
        } else if playQueue.indices.contains(currentIndex) {
            playTrackAt(playQueue, index: currentIndex)
        }
    }

    func playNext(manual: Bool) {
        guard !playQueue.isEmpty else { return }
        let nextIndex = (currentIndex + 1 < playQueue.count) ? currentIndex + 1 : 0
        if manual {
            playTrackAt(playQueue, index: nextIndex)
        } else {
            startCrossfadeToNext()
        }
    }

    func playPrevious() {
        guard !playQueue.isEmpty else { return }
        if positionSec > 3.0 {
            seek(toSeconds: 0)
            return
        }
        let prevIndex = currentIndex > 0 ? currentIndex - 1 : playQueue.count - 1
        playTrackAt(playQueue, index: prevIndex)
    }

    func seek(toSeconds target: Double) {
        guard durationSec > 0, let player = decks[activeDeck] else { return }
        cancelActiveCrossfade()
        let otherIndex = 1 - activeDeck
        decks[otherIndex]?.stop()
        decks[otherIndex]?.volume = 0
        decks[otherIndex] = nil
        player.volume = 1.0

        let clamped = min(max(target, 0), durationSec)
        player.currentTime = clamped
        positionSec = clamped
        progress = clamped / durationSec
        updateNowPlayingInfo()
    }

    func finishSeeking() {
        guard durationSec > 0, currentTrack != nil else {
            isSeeking = false
            return
        }
        seek(toSeconds: seekProgress * durationSec)
        isSeeking = false
    }

    func startCrossfadeToNext() {
        guard !playQueue.isEmpty, !isCrossfading else { return }
        let nextIndex = (currentIndex + 1 < playQueue.count) ? currentIndex + 1 : 0
        let nextTrack = playQueue[nextIndex]
        let outIndex = activeDeck
        let inIndex = 1 - activeDeck

        guard let outPlayer = decks[outIndex],
              let nextURL = nextTrack.url,
              settings.transitionMode != .off,
              nextTrack.id != currentTrack?.id,
              outPlayer.isPlaying else {
            playTrackAt(playQueue, index: nextIndex)
            return
        }

        let decision = CrossfadePlanner.plan(
            mode: settings.transitionMode,
            requestedSec: settings.crossfadeSec,
            trackDurationSec: max(outPlayer.duration, durationSec),
            queueCount: playQueue.count
        )

        guard decision.shouldCrossfade else {
            playTrackAt(playQueue, index: nextIndex)
            return
        }

        guard let inPlayer = try? AVAudioPlayer(contentsOf: nextURL) else {
            playTrackAt(playQueue, index: nextIndex)
            return
        }

        cancelActiveCrossfade()
        isCrossfading = true
        inPlayer.delegate = self
        inPlayer.volume = 0
        inPlayer.prepareToPlay()
        inPlayer.play()
        decks[inIndex] = inPlayer
        recordPlayedTrack(nextTrack)

        let modeSnapshot = settings.transitionMode
        let fadeMs = decision.effectiveDurationSec * 1000.0
        let stepMs: Double = 40.0
        let steps = min(max(Int(fadeMs / stepMs), 12), 300)

        crossfadeTask = Task { [weak self] in
            guard let self else { return }
            for i in 1...steps {
                if Task.isCancelled { return }
                let (outVol, inVol) = CrossfadePlanner.gains(
                    progress: Double(i) / Double(steps),
                    mode: modeSnapshot
                )
                outPlayer.volume = outVol
                inPlayer.volume = inVol
                try? await Task.sleep(nanoseconds: 40_000_000)
            }
            if Task.isCancelled { return }
            outPlayer.stop()
            outPlayer.volume = 0
            self.decks[outIndex] = nil
            inPlayer.volume = 1.0
            self.activeDeck = inIndex
            self.currentIndex = nextIndex
            self.currentTrack = nextTrack
            self.durationSec = max(inPlayer.duration, self.displayDuration(for: nextTrack))
            if inPlayer.duration > 0 {
                self.cachedDurations[nextTrack.id] = inPlayer.duration
            }
            self.positionSec = inPlayer.currentTime
            self.isCrossfading = false
            self.isPlaying = inPlayer.isPlaying
            self.updateNowPlayingInfo()
        }
    }

    private func startPollingLoop() {
        pollingTask?.cancel()
        pollingTask = Task { [weak self] in
            while !Task.isCancelled {
                guard let self else { return }
                if let player = self.decks[self.activeDeck] {
                    let pos = max(0, player.currentTime)
                    let dur = player.duration > 0 ? player.duration : (self.currentTrack.map { self.displayDuration(for: $0) } ?? 0)
                    if let activeTrack = self.currentTrack, player.duration > 0 {
                        self.cachedDurations[activeTrack.id] = player.duration
                    }
                    self.positionSec = pos
                    self.durationSec = dur
                    if !self.isSeeking {
                        self.progress = dur > 0 ? min(max(pos / dur, 0), 1) : 0
                    }
                    if !self.isCrossfading {
                        self.isPlaying = player.isPlaying
                    }

                    if !self.isCrossfading && player.isPlaying && dur > 3.0 && self.playQueue.count > 1 {
                        let decision = CrossfadePlanner.plan(
                            mode: self.settings.transitionMode,
                            requestedSec: self.settings.crossfadeSec,
                            trackDurationSec: dur,
                            queueCount: self.playQueue.count
                        )
                        let remaining = dur - pos
                        if remaining > 0 && remaining <= decision.triggerRemainingSec {
                            self.startCrossfadeToNext()
                        }
                    }
                }
                try? await Task.sleep(nanoseconds: 180_000_000)
            }
        }
    }

    nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        Task { @MainActor [weak self] in
            guard let self else { return }
            guard !self.isCrossfading, player === self.decks[self.activeDeck] else { return }
            if !self.playQueue.isEmpty {
                let nextIndex = (self.currentIndex + 1 < self.playQueue.count) ? self.currentIndex + 1 : 0
                self.playTrackAt(self.playQueue, index: nextIndex)
            } else {
                self.isPlaying = false
                self.positionSec = 0
                self.progress = 0
            }
        }
    }

    // MARK: - Queue

    func enqueueEnd(_ track: AudioTrackItem) {
        if playQueue.isEmpty {
            playTrackAt([track], index: 0)
            return
        }
        if !playQueue.contains(where: { $0.id == track.id }) {
            playQueue.append(track)
        }
        showToast("\"\(track.title)\" sıraya eklendi")
    }

    func enqueueNext(_ track: AudioTrackItem) {
        guard playQueue.indices.contains(currentIndex) else {
            playTrackAt([track], index: 0)
            return
        }
        let currentId = currentTrack?.id
        playQueue.removeAll { $0.id == track.id && $0.id != currentId }
        let safeCurrent = playQueue.firstIndex(where: { $0.id == currentId }) ?? 0
        let insertIndex = min(safeCurrent + 1, playQueue.count)
        playQueue.insert(track, at: insertIndex)
        currentIndex = safeCurrent
        showToast("\"\(track.title)\" sıradaki olarak ayarlandı")
    }

    func enqueueMany(_ tracks: [AudioTrackItem]) {
        guard !tracks.isEmpty else { return }
        if playQueue.isEmpty {
            playTrackAt(tracks, index: 0)
            showToast("\(tracks.count) parça sıraya eklendi ve başlatıldı")
            return
        }
        let existingIds = Set(playQueue.map { $0.id })
        let toAdd = tracks.filter { !existingIds.contains($0.id) }
        if !toAdd.isEmpty {
            playQueue.append(contentsOf: toAdd)
            showToast("\(toAdd.count) parça sıraya eklendi")
        } else {
            showToast("Seçili parçalar zaten sırada")
        }
    }

    // MARK: - Play History (rolling 24h archive, displayed for 6/12/24h window)

    private func recordPlayedTrack(_ track: AudioTrackItem) {
        var enriched = track
        if enriched.durationSec <= 0 {
            enriched.durationSec = cachedDurations[track.id] ?? 0
        }
        let nowMs = Date().timeIntervalSince1970 * 1000.0
        let updated = HistoryStore.pruneTo24h(
            [HistoryEntry(track: enriched, playedAtMs: nowMs)] + playHistory,
            nowMs: nowMs
        )
        playHistory = updated
        persistence.saveHistory(updated)
    }

    func clearHistory() {
        playHistory = []
        persistence.saveHistory([])
        showToast("Çalma arşivi temizlendi")
    }

    // MARK: - Playlists

    func addTracks(_ tracks: [AudioTrackItem], toPlaylistId playlistId: String) {
        guard !tracks.isEmpty,
              let idx = playlists.firstIndex(where: { $0.id == playlistId }) else { return }
        let existing = Set(playlists[idx].tracks.map { $0.id })
        let toAdd = tracks.filter { !existing.contains($0.id) }
        playlists[idx].tracks.append(contentsOf: toAdd)
        persistence.savePlaylists(playlists)
        if !toAdd.isEmpty {
            showToast("\(toAdd.count) parça \"\(playlists[idx].name)\" listesine eklendi")
        } else {
            showToast("Seçili parçalar listede zaten var")
        }
    }

    func createPlaylist(name: String, initialTracks: [AudioTrackItem] = []) {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }
        var seen = Set<String>()
        let unique = initialTracks.filter { item in
            if seen.contains(item.id) { return false }
            seen.insert(item.id)
            return true
        }
        let pl = UserPlaylist(
            id: "pl_\(UUID().uuidString.prefix(8))",
            name: trimmed,
            isSystemLiked: false,
            tracks: unique
        )
        playlists.append(pl)
        persistence.savePlaylists(playlists)
        if !unique.isEmpty {
            showToast("\"\(trimmed)\" oluşturuldu (\(unique.count) parça eklendi)")
        } else {
            showToast("\"\(trimmed)\" listesi oluşturuldu")
        }
    }

    func removeTrack(trackId: String, fromPlaylistId playlistId: String) {
        guard let idx = playlists.firstIndex(where: { $0.id == playlistId }) else { return }
        playlists[idx].tracks.removeAll { $0.id == trackId }
        persistence.savePlaylists(playlists)
    }

    func deletePlaylist(id: String) {
        playlists.removeAll { $0.id == id && !$0.isSystemLiked }
        persistence.savePlaylists(playlists)
        showToast("Liste silindi")
    }
}
