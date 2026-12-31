import SwiftUI

struct FilesTabView: View {
    @EnvironmentObject private var engine: DualDeckAudioEngine
    let onOpenPlaylistPicker: ([AudioTrackItem]) -> Void

    @State private var openedFolderName: String?
    @State private var selectionMode = false
    @State private var selectedIds: Set<String> = []
    @State private var showFolderPicker = false

    var body: some View {
        ScrollView {
            LazyVStack(spacing: 6) {
                if let folderName = openedFolderName,
                   let group = engine.folderGroups.first(where: { $0.folderName == folderName }) {
                    openedFolderView(group)
                } else {
                    foldersOverview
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

    @ViewBuilder
    private var foldersOverview: some View {
        HStack {
            Text("Dosyalar")
                .font(.system(size: 19, weight: .bold))
                .foregroundColor(UlcTheme.textPrimary)
            Spacer()
            Button {
                showFolderPicker = true
            } label: {
                HStack(spacing: 4) {
                    Image(systemName: "folder.badge.plus")
                    Text("Klasör Ekle")
                }
                .font(.system(size: 12, weight: .semibold))
                .foregroundColor(AppBrand.accentSecondary)
                .padding(.horizontal, 10)
                .padding(.vertical, 6)
                .background(RoundedRectangle(cornerRadius: 8).fill(UlcTheme.card))
            }
            .buttonStyle(.plain)
        }
        .padding(.bottom, 2)

        if engine.folderGroups.isEmpty {
            Text("Henüz taranmış klasör yok. Dosyalar uygulamasından müzik içeren bir klasör seçin veya parçaları ULC Player Belgeler klasörüne kopyalayın.")
                .font(.system(size: 13))
                .foregroundColor(UlcTheme.textSecondary)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(16)
                .background(RoundedRectangle(cornerRadius: 14).fill(UlcTheme.card))
        } else {
            ForEach(engine.folderGroups) { group in
                HStack(spacing: 12) {
                    Image(systemName: "folder.fill")
                        .font(.system(size: 20))
                        .foregroundColor(AppBrand.accentPrimary)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(group.folderName)
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundColor(UlcTheme.textPrimary)
                            .lineLimit(1)
                        Text("\(group.tracks.count) .mp3 / .wav dosya")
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
                .background(RoundedRectangle(cornerRadius: 14).fill(UlcTheme.card))
                .contentShape(Rectangle())
                .onTapGesture {
                    openedFolderName = group.folderName
                    selectionMode = false
                    selectedIds = []
                }
            }
        }
    }

    @ViewBuilder
    private func openedFolderView(_ group: AudioFolderGroup) -> some View {
        HStack(spacing: 8) {
            Button {
                openedFolderName = nil
                selectionMode = false
                selectedIds = []
            } label: {
                Image(systemName: "chevron.left")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundColor(UlcTheme.textPrimary)
                    .frame(width: 34, height: 36)
            }
            .buttonStyle(.plain)

            Text(group.folderName)
                .font(.system(size: 18, weight: .bold))
                .foregroundColor(UlcTheme.textPrimary)
                .lineLimit(1)
                .frame(maxWidth: .infinity, alignment: .leading)

            Button {
                let all = Set(group.tracks.map { $0.id })
                if selectionMode && selectedIds.count == all.count {
                    selectionMode = false
                    selectedIds = []
                } else {
                    selectionMode = true
                    selectedIds = all
                }
            } label: {
                Text(selectionMode && selectedIds.count == group.tracks.count ? "Temizle" : "Tümünü Seç")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundColor(AppBrand.accentSecondary)
            }
            .buttonStyle(.plain)

            Text("\(group.tracks.count)")
                .font(.system(size: 12))
                .foregroundColor(UlcTheme.textSecondary)
        }
        .padding(.bottom, 2)

        if selectionMode && !selectedIds.isEmpty {
            HStack(spacing: 8) {
                Button {
                    let picked = group.tracks.filter { selectedIds.contains($0.id) }
                    engine.enqueueMany(picked)
                    selectionMode = false
                    selectedIds = []
                } label: {
                    Text("Sıraya Ekle (\(selectedIds.count))")
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundColor(AppBrand.accentSecondary)
                        .frame(maxWidth: .infinity, minHeight: 38)
                        .background(
                            RoundedRectangle(cornerRadius: 10)
                                .stroke(AppBrand.accentSecondary.opacity(0.6), lineWidth: 1)
                        )
                }
                .buttonStyle(.plain)

                Button {
                    let picked = group.tracks.filter { selectedIds.contains($0.id) }
                    if !picked.isEmpty { onOpenPlaylistPicker(picked) }
                } label: {
                    Text("Listeye Ekle")
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundColor(UlcTheme.background)
                        .frame(maxWidth: .infinity, minHeight: 38)
                        .background(RoundedRectangle(cornerRadius: 10).fill(AppBrand.accentPrimary))
                }
                .buttonStyle(.plain)
            }
            .padding(.vertical, 4)
        }

        let recentIds = engine.recentTrackIds
        ForEach(Array(group.tracks.enumerated()), id: \.element.id) { idx, track in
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
                onPlayNow: { engine.playTrackAt(group.tracks, index: idx) },
                onPlayNext: { engine.enqueueNext(track) },
                onAddToQueue: { engine.enqueueEnd(track) },
                onAddToPlaylist: { onOpenPlaylistPicker([track]) }
            )
        }
    }
}
