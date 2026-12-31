import SwiftUI

struct PlaylistPickerSheet: View {
    @EnvironmentObject private var engine: DualDeckAudioEngine
    @Environment(\.dismiss) private var dismiss

    let tracks: [AudioTrackItem]
    @State private var newName: String = ""

    var body: some View {
        NavigationStack {
            List {
                Section {
                    HStack(spacing: 10) {
                        TextField("Yeni liste adı...", text: $newName)
                            .textFieldStyle(.plain)
                            .foregroundColor(UlcTheme.textPrimary)
                        Button("Oluştur ve Ekle") {
                            let trimmed = newName.trimmingCharacters(in: .whitespacesAndNewlines)
                            guard !trimmed.isEmpty else { return }
                            engine.createPlaylist(name: trimmed, initialTracks: tracks)
                            dismiss()
                        }
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundColor(AppBrand.accentPrimary)
                        .disabled(newName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                    }
                    .listRowBackground(UlcTheme.card)
                } header: {
                    Text("Yeni Liste Oluştur")
                        .foregroundColor(UlcTheme.textSecondary)
                }

                Section {
                    ForEach(engine.playlists) { playlist in
                        Button {
                            engine.addTracks(tracks, toPlaylistId: playlist.id)
                            dismiss()
                        } label: {
                            HStack {
                                Image(systemName: playlist.isSystemLiked ? "heart.fill" : "music.note.list")
                                    .foregroundColor(AppBrand.accentPrimary)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(playlist.name)
                                        .foregroundColor(UlcTheme.textPrimary)
                                        .font(.system(size: 15, weight: .medium))
                                    Text("\(playlist.tracks.count) parça")
                                        .foregroundColor(UlcTheme.textSecondary)
                                        .font(.system(size: 12))
                                }
                                Spacer()
                                Image(systemName: "plus.circle.fill")
                                    .foregroundColor(AppBrand.accentSecondary)
                            }
                        }
                        .listRowBackground(UlcTheme.card)
                    }
                } header: {
                    Text("Mevcut Listeye Ekle (\(tracks.count) parça)")
                        .foregroundColor(UlcTheme.textSecondary)
                }
            }
            .scrollContentBackground(.hidden)
            .background(UlcTheme.background)
            .navigationTitle("Listeye Ekle")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Kapat") { dismiss() }
                        .foregroundColor(UlcTheme.textSecondary)
                }
            }
        }
    }
}
