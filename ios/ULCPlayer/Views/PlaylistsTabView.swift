import SwiftUI

struct PlaylistsTabView: View {
    @EnvironmentObject private var engine: DualDeckAudioEngine
    let onOpenPlaylistPicker: ([AudioTrackItem]) -> Void

    @State private var openedPlaylistId: String?
    @State private var showQueue = false
    @State private var showHistory = false
    @State private var showNewPlaylistAlert = false
    @State private var newPlaylistName = ""

    var body: some View {
        ScrollView {
            LazyVStack(spacing: 8) {
                if showHistory {
                    historyDetailView
                } else if showQueue {
                    queueDetailView
                } else if let plId = openedPlaylistId,
                          let playlist = engine.playlists.first(where: { $0.id == plId }) {
                    playlistDetailView(playlist)
                } else {
                    playlistsOverview
                }
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 8)
        }
        .alert("Yeni Liste Oluştur", isPresented: $showNewPlaylistAlert) {
            TextField("Liste adı", text: $newPlaylistName)
            Button("Vazgeç", role: .cancel) { newPlaylistName = "" }
            Button("Oluştur") {
                engine.createPlaylist(name: newPlaylistName)
                newPlaylistName = ""
            }
        }
    }

    @ViewBuilder
    private var playlistsOverview: some View {
        HStack {
            Text("Listeler")
                .font(.system(size: 19, weight: .bold))
                .foregroundColor(UlcTheme.textPrimary)
            Spacer()
            Button {
                showNewPlaylistAlert = true
            } label: {
                HStack(spacing: 4) {
                    Image(systemName: "plus")
                    Text("Yeni Liste")
                }
                .font(.system(size: 12, weight: .semibold))
                .foregroundColor(UlcTheme.background)
                .padding(.horizontal, 12)
                .padding(.vertical, 7)
                .background(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .fill(AppBrand.accentPrimary)
                )
            }
            .buttonStyle(.plain)
        }
        .padding(.bottom, 2)

        // Queue Card
        summaryCard(
            icon: "list.bullet",
            title: "Sıradaki Parçalar",
            subtitle: "\(engine.playQueue.count) parça sırada",
            action: { showQueue = true }
        )

        // Rolling History Archive Card (6 / 12 / 24h)
        summaryCard(
            icon: "clock.arrow.circlepath",
            title: "Çalma Arşivi (Son \(engine.settings.historyHours) Saat)",
            subtitle: "\(engine.recentHistoryEntries.count) parça · * işareti ile gösterilir",
            action: { showHistory = true }
        )

        ForEach(engine.playlists) { pl in
            HStack(spacing: 12) {
                Image(systemName: pl.isSystemLiked ? "heart.fill" : "music.note.list")
                    .font(.system(size: 20))
                    .foregroundColor(AppBrand.accentPrimary)
                    .frame(width: 28)

                VStack(alignment: .leading, spacing: 2) {
                    Text(pl.name)
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundColor(UlcTheme.textPrimary)
                        .lineLimit(1)
                    Text("\(pl.tracks.count) parça")
                        .font(.system(size: 12))
                        .foregroundColor(UlcTheme.textSecondary)
                }
                .frame(maxWidth: .infinity, alignment: .leading)

                if !pl.isSystemLiked {
                    Button {
                        engine.deletePlaylist(id: pl.id)
                    } label: {
                        Image(systemName: "trash")
                            .font(.system(size: 15))
                            .foregroundColor(UlcTheme.textSecondary)
                            .frame(width: 36, height: 36)
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 12)
            .background(
                RoundedRectangle(cornerRadius: 14, style: .continuous)
                    .fill(UlcTheme.card)
            )
            .contentShape(Rectangle())
            .onTapGesture { openedPlaylistId = pl.id }
        }
    }

    @ViewBuilder
    private var historyDetailView: some View {
        let tracks = engine.recentHistoryEntries.map { $0.track }
        detailHeader(
            title: "Son \(engine.settings.historyHours) Saat",
            subtitle: "\(tracks.count) çalınan parça",
            trailingTitle: tracks.isEmpty ? nil : "Temizle",
            onBack: { showHistory = false },
            onTrailing: { engine.clearHistory() }
        )

        if tracks.isEmpty {
            Text("Son \(engine.settings.historyHours) saat içinde çalınmış parça yok. Süreyi Ayarlar menüsünden (6 / 12 / 24 saat) değiştirebilirsiniz.")
                .font(.system(size: 13))
                .foregroundColor(UlcTheme.textSecondary)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(16)
                .background(RoundedRectangle(cornerRadius: 14).fill(UlcTheme.card))
        } else {
            ForEach(Array(tracks.enumerated()), id: \.offset) { idx, track in
                TrackRowView(
                    track: track,
                    isActive: engine.currentTrack?.id == track.id,
                    isPlaying: engine.currentTrack?.id == track.id && engine.isPlaying,
                    isRecentlyPlayed: true,
                    compactMode: engine.settings.compactListView,
                    displayDurationSec: engine.displayDuration(for: track),
                    onPlayNow: { engine.playTrackAt(tracks, index: idx) },
                    onPlayNext: { engine.enqueueNext(track) },
                    onAddToQueue: { engine.enqueueEnd(track) },
                    onAddToPlaylist: { onOpenPlaylistPicker([track]) }
                )
            }
        }
    }

    @ViewBuilder
    private var queueDetailView: some View {
        let tracks = engine.playQueue
        detailHeader(
            title: "Sıradaki Parçalar",
            subtitle: "\(tracks.count) parça",
            trailingTitle: nil,
            onBack: { showQueue = false },
            onTrailing: {}
        )

        if tracks.isEmpty {
            Text("Çalma sırası boş.")
                .font(.system(size: 13))
                .foregroundColor(UlcTheme.textSecondary)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(16)
                .background(RoundedRectangle(cornerRadius: 14).fill(UlcTheme.card))
        } else {
            let recentIds = engine.recentTrackIds
            ForEach(Array(tracks.enumerated()), id: \.offset) { idx, track in
                TrackRowView(
                    track: track,
                    isActive: engine.currentTrack?.id == track.id,
                    isPlaying: engine.currentTrack?.id == track.id && engine.isPlaying,
                    isRecentlyPlayed: recentIds.contains(track.id),
                    compactMode: engine.settings.compactListView,
                    displayDurationSec: engine.displayDuration(for: track),
                    onPlayNow: { engine.playTrackAt(tracks, index: idx) },
                    onPlayNext: { engine.enqueueNext(track) },
                    onAddToQueue: { engine.enqueueEnd(track) },
                    onAddToPlaylist: { onOpenPlaylistPicker([track]) }
                )
            }
        }
    }

    @ViewBuilder
    private func playlistDetailView(_ playlist: UserPlaylist) -> some View {
        detailHeader(
            title: playlist.name,
            subtitle: "\(playlist.tracks.count) parça",
            trailingTitle: playlist.tracks.isEmpty ? nil : "Çal",
            onBack: { openedPlaylistId = nil },
            onTrailing: { engine.playTrackAt(playlist.tracks, index: 0) }
        )

        if playlist.tracks.isEmpty {
            Text("Bu listede henüz parça yok.")
                .font(.system(size: 13))
                .foregroundColor(UlcTheme.textSecondary)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(16)
                .background(RoundedRectangle(cornerRadius: 14).fill(UlcTheme.card))
        } else {
            let recentIds = engine.recentTrackIds
            ForEach(Array(playlist.tracks.enumerated()), id: \.element.id) { idx, track in
                TrackRowView(
                    track: track,
                    isActive: engine.currentTrack?.id == track.id,
                    isPlaying: engine.currentTrack?.id == track.id && engine.isPlaying,
                    isRecentlyPlayed: recentIds.contains(track.id),
                    compactMode: engine.settings.compactListView,
                    displayDurationSec: engine.displayDuration(for: track),
                    removeLabel: "Listeden Kaldır",
                    onRemove: { engine.removeTrack(trackId: track.id, fromPlaylistId: playlist.id) },
                    onPlayNow: { engine.playTrackAt(playlist.tracks, index: idx) },
                    onPlayNext: { engine.enqueueNext(track) },
                    onAddToQueue: { engine.enqueueEnd(track) },
                    onAddToPlaylist: { onOpenPlaylistPicker([track]) }
                )
            }
        }
    }

    private func summaryCard(icon: String, title: String, subtitle: String, action: @escaping () -> Void) -> some View {
        HStack(spacing: 12) {
            Image(systemName: icon)
                .font(.system(size: 20))
                .foregroundColor(AppBrand.accentPrimary)
                .frame(width: 28)

            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundColor(UlcTheme.textPrimary)
                Text(subtitle)
                    .font(.system(size: 12))
                    .foregroundColor(UlcTheme.textSecondary)
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            Image(systemName: "chevron.right")
                .font(.system(size: 13, weight: .semibold))
                .foregroundColor(UlcTheme.textSecondary)
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 12)
        .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(UlcTheme.card))
        .contentShape(Rectangle())
        .onTapGesture(perform: action)
    }

    private func detailHeader(
        title: String,
        subtitle: String,
        trailingTitle: String?,
        onBack: @escaping () -> Void,
        onTrailing: @escaping () -> Void
    ) -> some View {
        HStack(spacing: 8) {
            Button(action: onBack) {
                Image(systemName: "chevron.left")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundColor(UlcTheme.textPrimary)
                    .frame(width: 36, height: 36)
            }
            .buttonStyle(.plain)

            VStack(alignment: .leading, spacing: 1) {
                Text(title)
                    .font(.system(size: 18, weight: .bold))
                    .foregroundColor(UlcTheme.textPrimary)
                Text(subtitle)
                    .font(.system(size: 12))
                    .foregroundColor(UlcTheme.textSecondary)
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            if let trailingTitle {
                Button(trailingTitle, action: onTrailing)
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundColor(AppBrand.accentSecondary)
            }
        }
        .padding(.bottom, 4)
    }
}
