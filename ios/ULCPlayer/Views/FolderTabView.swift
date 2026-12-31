import SwiftUI

struct FolderTabView: View {
    @EnvironmentObject private var engine: DualDeckAudioEngine
    let onOpenPlaylistPicker: ([AudioTrackItem]) -> Void

    @State private var selectionMode = false
    @State private var selectedIds: Set<String> = []
    @State private var showFolderPicker = false

    private var tracks: [AudioTrackItem] {
        engine.folderTabTracks
    }

    var body: some View {
        ScrollView {
            LazyVStack(spacing: 6) {
                // Compact folder header: folder name heading + Tümünü Seç left of file count
                HStack(alignment: .center, spacing: 8) {
                    Text(engine.folderTabTitle)
                        .font(.system(size: 19, weight: .bold))
                        .foregroundColor(UlcTheme.textPrimary)
                        .lineLimit(1)
                        .frame(maxWidth: .infinity, alignment: .leading)

                    if !tracks.isEmpty {
                        Button {
                            let allIds = Set(tracks.map { $0.id })
                            if selectionMode && selectedIds.count == allIds.count {
                                selectionMode = false
                                selectedIds = []
                            } else {
                                selectionMode = true
                                selectedIds = allIds
                            }
                        } label: {
                            HStack(spacing: 4) {
                                Image(systemName: "checklist")
                                    .font(.system(size: 13))
                                Text(selectionMode && selectedIds.count == tracks.count ? "Temizle" : "Tümünü Seç")
                                    .font(.system(size: 12, weight: .semibold))
                            }
                            .foregroundColor(AppBrand.accentSecondary)
                            .padding(.horizontal, 8)
                            .padding(.vertical, 6)
                            .background(
                                RoundedRectangle(cornerRadius: 8, style: .continuous)
                                    .fill(UlcTheme.card)
                            )
                        }
                        .buttonStyle(.plain)
                    }

                    Text("\(tracks.count) dosya")
                        .font(.system(size: 12, weight: .medium))
                        .foregroundColor(UlcTheme.textSecondary)
                }
                .padding(.bottom, 2)

                if selectionMode && !selectedIds.isEmpty {
                    HStack(spacing: 8) {
                        Button {
                            let picked = tracks.filter { selectedIds.contains($0.id) }
                            engine.enqueueMany(picked)
                            selectionMode = false
                            selectedIds = []
                        } label: {
                            Text("Sıraya Ekle (\(selectedIds.count))")
                                .font(.system(size: 12, weight: .semibold))
                                .foregroundColor(AppBrand.accentSecondary)
                                .frame(maxWidth: .infinity, minHeight: 38)
                                .background(
                                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                                        .stroke(AppBrand.accentSecondary.opacity(0.6), lineWidth: 1)
                                )
                        }
                        .buttonStyle(.plain)

                        Button {
                            let picked = tracks.filter { selectedIds.contains($0.id) }
                            if !picked.isEmpty {
                                onOpenPlaylistPicker(picked)
                            }
                        } label: {
                            HStack(spacing: 4) {
                                Image(systemName: "text.badge.plus")
                                Text("Listeye Ekle")
                            }
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundColor(UlcTheme.background)
                            .frame(maxWidth: .infinity, minHeight: 38)
                            .background(
                                RoundedRectangle(cornerRadius: 10, style: .continuous)
                                    .fill(AppBrand.accentPrimary)
                            )
                        }
                        .buttonStyle(.plain)

                        Button {
                            selectionMode = false
                            selectedIds = []
                        } label: {
                            Image(systemName: "xmark")
                                .foregroundColor(UlcTheme.textSecondary)
                                .frame(width: 34, height: 34)
                        }
                        .buttonStyle(.plain)
                    }
                    .padding(.vertical, 4)
                }

                if engine.isScanning {
                    ProgressView()
                        .tint(AppBrand.accentPrimary)
                        .padding(.vertical, 28)
                } else if tracks.isEmpty {
                    VStack(spacing: 12) {
                        Image(systemName: "folder.badge.plus")
                            .font(.system(size: 32))
                            .foregroundColor(AppBrand.accentPrimary)
                        Text("Henüz .mp3 veya .wav dosyası bulunamadı.")
                            .font(.system(size: 14, weight: .medium))
                            .foregroundColor(UlcTheme.textPrimary)
                        Text("Dosyalar uygulamasından bir müzik klasörü seçebilir veya parçaları uygulamanın Belgeler klasörüne kopyalayabilirsiniz.")
                            .font(.system(size: 12))
                            .foregroundColor(UlcTheme.textSecondary)
                            .multilineTextAlignment(.center)
                        Button {
                            showFolderPicker = true
                        } label: {
                            Text("Klasör Seç")
                                .font(.system(size: 14, weight: .semibold))
                                .foregroundColor(UlcTheme.background)
                                .padding(.horizontal, 20)
                                .padding(.vertical, 10)
                                .background(
                                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                                        .fill(AppBrand.accentPrimary)
                                )
                        }
                        .buttonStyle(.plain)
                    }
                    .frame(maxWidth: .infinity)
                    .padding(20)
                    .background(
                        RoundedRectangle(cornerRadius: 14, style: .continuous)
                            .fill(UlcTheme.card)
                    )
                } else {
                    let recentIds = engine.recentTrackIds
                    ForEach(Array(tracks.enumerated()), id: \.element.id) { idx, track in
                        TrackRowView(
                            track: track,
                            isActive: engine.currentTrack?.id == track.id,
                            isPlaying: engine.currentTrack?.id == track.id && engine.isPlaying,
                            isRecentlyPlayed: recentIds.contains(track.id),
                            compactMode: engine.settings.compactListView,
                            displayDurationSec: engine.displayDuration(for: track),
                            selectionMode: selectionMode,
                            selected: selectedIds.contains(track.id),
                            onToggleSelect: {
                                selectionMode = true
                                if selectedIds.contains(track.id) {
                                    selectedIds.remove(track.id)
                                    if selectedIds.isEmpty { selectionMode = false }
                                } else {
                                    selectedIds.insert(track.id)
                                }
                            },
                            onPlayNow: { engine.playTrackAt(tracks, index: idx) },
                            onPlayNext: { engine.enqueueNext(track) },
                            onAddToQueue: { engine.enqueueEnd(track) },
                            onAddToPlaylist: { onOpenPlaylistPicker([track]) }
                        )
                    }
                }
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 8)
        }
        .sheet(isPresented: $showFolderPicker) {
            FolderPicker { url in
                engine.setFolderSelection(url)
            }
        }
    }
}
