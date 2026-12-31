import SwiftUI

struct MainTabView: View {
    @EnvironmentObject private var engine: DualDeckAudioEngine

    @State private var selectedTab: UlcTab = .folder
    @State private var showSettings = false
    @State private var playlistPickerTracks: [AudioTrackItem]? = nil

    var body: some View {
        ZStack(alignment: .bottom) {
            UlcTheme.background.ignoresSafeArea()

            VStack(spacing: 0) {
                topBar

                ZStack {
                    switch selectedTab {
                    case .folder:
                        FolderTabView { picked in
                            playlistPickerTracks = picked
                        }
                    case .playlists:
                        PlaylistsTabView { picked in
                            playlistPickerTracks = picked
                        }
                    case .files:
                        FilesTabView { picked in
                            playlistPickerTracks = picked
                        }
                    case .youtube:
                        YouTubeTabView(isTabActive: selectedTab == .youtube)
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)

                miniPlayerBar
                bottomTabBar
            }

            if let toast = engine.toastMessage {
                Text(toast)
                    .font(.system(size: 13, weight: .medium))
                    .foregroundColor(UlcTheme.textPrimary)
                    .padding(.horizontal, 14)
                    .padding(.vertical, 9)
                    .background(
                        Capsule()
                            .fill(UlcTheme.cardSelected)
                            .overlay(Capsule().stroke(UlcTheme.border, lineWidth: 1))
                    )
                    .padding(.bottom, 150)
                    .transition(.opacity)
            }
        }
        .sheet(isPresented: $showSettings) {
            SettingsSheetView()
        }
        .sheet(isPresented: Binding(
            get: { playlistPickerTracks != nil },
            set: { if !$0 { playlistPickerTracks = nil } }
        )) {
            if let tracks = playlistPickerTracks {
                PlaylistPickerSheet(tracks: tracks)
            }
        }
    }

    private var topBar: some View {
        HStack(spacing: 8) {
            HStack(spacing: 6) {
                Text("ULC Player")
                    .font(.system(size: 18, weight: .bold))
                    .foregroundColor(UlcTheme.textPrimary)
                if AppBrand.isPro {
                    Text("PRO")
                        .font(.system(size: 10, weight: .heavy))
                        .foregroundColor(UlcTheme.background)
                        .padding(.horizontal, 6)
                        .padding(.vertical, 2)
                        .background(
                            RoundedRectangle(cornerRadius: 6, style: .continuous)
                                .fill(AppBrand.accentSecondary)
                        )
                }
            }

            Spacer()

            // Compact / Card list view toggle
            Button {
                engine.updateSettings { $0.compactListView.toggle() }
            } label: {
                Image(systemName: engine.settings.compactListView ? "rectangle.grid.1x2" : "list.bullet")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundColor(UlcTheme.textPrimary)
                    .frame(width: 40, height: 40)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(engine.settings.compactListView ? "Kart Görünümü" : "Kompakt Liste")

            // Refresh library
            Button {
                Task { await engine.scanAllLibraries() }
            } label: {
                Image(systemName: "arrow.clockwise")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundColor(AppBrand.accentSecondary)
                    .frame(width: 40, height: 40)
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Yenile")

            // Settings
            Button {
                showSettings = true
            } label: {
                Image(systemName: "gearshape.fill")
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundColor(AppBrand.accentPrimary)
                    .frame(width: 40, height: 40)
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Ayarlar")
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 6)
        .background(UlcTheme.background)
    }

    private var miniPlayerBar: some View {
        let displayedProgress = engine.isSeeking ? engine.seekProgress : engine.progress
        let displayedPos = (engine.isSeeking && engine.durationSec > 0)
            ? engine.seekProgress * engine.durationSec
            : engine.positionSec

        return VStack(spacing: 4) {
            Slider(
                value: Binding(
                    get: { min(max(displayedProgress, 0), 1) },
                    set: { value in
                        guard engine.durationSec > 0, engine.currentTrack != nil else { return }
                        engine.isSeeking = true
                        engine.seekProgress = value
                    }
                ),
                in: 0...1,
                onEditingChanged: { editing in
                    if !editing && engine.isSeeking {
                        engine.finishSeeking()
                    }
                }
            )
            .disabled(engine.currentTrack == nil || engine.durationSec <= 0)
            .tint(AppBrand.accentPrimary)
            .padding(.horizontal, 12)
            .padding(.top, 4)

            HStack(spacing: 10) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(engine.currentTrack?.title ?? (engine.selectedFolderURL?.lastPathComponent ?? "Klasör seçilmedi"))
                        .font(.system(size: 13.5, weight: .semibold))
                        .foregroundColor(UlcTheme.textPrimary)
                        .lineLimit(1)

                    Text(miniSubtitle(posSec: displayedPos))
                        .font(.system(size: 11.5, design: .monospaced))
                        .foregroundColor(engine.isCrossfading ? AppBrand.accentSecondary : UlcTheme.textSecondary)
                        .lineLimit(1)
                }
                .frame(maxWidth: .infinity, alignment: .leading)

                Button { engine.playPrevious() } label: {
                    Image(systemName: "backward.fill")
                        .font(.system(size: 16))
                        .foregroundColor(UlcTheme.textPrimary)
                        .frame(width: 36, height: 38)
                }
                .buttonStyle(.plain)

                Button { engine.togglePlayPause() } label: {
                    Image(systemName: engine.isPlaying ? "pause.circle.fill" : "play.circle.fill")
                        .font(.system(size: 32))
                        .foregroundColor(AppBrand.accentPrimary)
                }
                .buttonStyle(.plain)

                Button { engine.playNext(manual: true) } label: {
                    Image(systemName: "forward.fill")
                        .font(.system(size: 16))
                        .foregroundColor(UlcTheme.textPrimary)
                        .frame(width: 36, height: 38)
                }
                .buttonStyle(.plain)
            }
            .padding(.horizontal, 12)
            .padding(.bottom, 6)
        }
        .background(UlcTheme.card)
    }

    private func miniSubtitle(posSec: Double) -> String {
        guard let track = engine.currentTrack else {
            return "\(engine.folderTabTracks.count) parça hazır"
        }
        var parts = ""
        if engine.isCrossfading {
            parts += "Crossfade · "
        }
        if engine.durationSec > 0 {
            let cur = UlcFormatters.duration(posSec)
            parts += (cur.isEmpty ? "0:00" : cur) + " / " + UlcFormatters.duration(engine.durationSec)
        } else {
            parts += track.artist
        }
        return parts
    }

    private var bottomTabBar: some View {
        HStack(spacing: 0) {
            ForEach(UlcTab.allCases) { tab in
                let active = selectedTab == tab
                Button {
                    selectedTab = tab
                } label: {
                    VStack(spacing: 3) {
                        Image(systemName: tab.systemImage)
                            .font(.system(size: 17))
                        Text(tab.title)
                            .font(.system(size: 10.5, weight: active ? .semibold : .medium))
                    }
                    .foregroundColor(active ? AppBrand.accentPrimary : UlcTheme.textSecondary)
                    .frame(maxWidth: .infinity, minHeight: 50)
                }
                .buttonStyle(.plain)
            }
        }
        .background(
            UlcTheme.background
                .overlay(alignment: .top) {
                    Rectangle().fill(UlcTheme.border).frame(height: 0.5)
                }
                .ignoresSafeArea(edges: .bottom)
        )
    }
}
