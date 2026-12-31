import SwiftUI

struct TrackRowView: View {
    let track: AudioTrackItem
    let isActive: Bool
    let isPlaying: Bool
    let isRecentlyPlayed: Bool
    let compactMode: Bool
    let displayDurationSec: Double
    var selectionMode: Bool = false
    var selected: Bool = false
    var onToggleSelect: (() -> Void)? = nil
    var removeLabel: String? = nil
    var onRemove: (() -> Void)? = nil
    let onPlayNow: () -> Void
    let onPlayNext: () -> Void
    let onAddToQueue: () -> Void
    let onAddToPlaylist: () -> Void

    private var durationText: String {
        UlcFormatters.duration(displayDurationSec)
    }

    private var rowBackground: Color {
        if selected { return UlcTheme.cardSelected }
        if isActive { return UlcTheme.cardActive }
        return UlcTheme.card
    }

    var body: some View {
        ZStack(alignment: .topLeading) {
            HStack(spacing: compactMode ? 6 : 10) {
                if selectionMode, let onToggleSelect {
                    Button(action: onToggleSelect) {
                        Image(systemName: selected ? "checkmark.circle.fill" : "circle")
                            .font(.system(size: 20))
                            .foregroundColor(selected ? AppBrand.accentPrimary : UlcTheme.textSecondary)
                            .frame(width: 28, height: 36)
                    }
                    .buttonStyle(.plain)
                } else if !compactMode {
                    Image(systemName: isActive ? "waveform" : "music.note")
                        .font(.system(size: 16, weight: .semibold))
                        .foregroundColor(isActive ? AppBrand.accentPrimary : UlcTheme.textSecondary)
                        .frame(width: 22)
                }

                if compactMode {
                    Text(track.title)
                        .font(.system(size: 13.5, weight: isActive ? .semibold : .medium))
                        .foregroundColor(isActive ? AppBrand.accentPrimary : UlcTheme.textPrimary)
                        .lineLimit(1)
                        .frame(maxWidth: .infinity, alignment: .leading)

                    if !durationText.isEmpty {
                        Text(durationText)
                            .font(.system(size: 11.5, design: .monospaced))
                            .foregroundColor(UlcTheme.textSecondary)
                            .lineLimit(1)
                    }
                } else {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(track.title)
                            .font(.system(size: 14, weight: isActive ? .semibold : .medium))
                            .foregroundColor(isActive ? AppBrand.accentPrimary : UlcTheme.textPrimary)
                            .lineLimit(1)

                        Text(cardSubtitle)
                            .font(.system(size: 12))
                            .foregroundColor(UlcTheme.textSecondary)
                            .lineLimit(1)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }

                // Direct Play button
                Button(action: onPlayNow) {
                    Image(systemName: (isActive && isPlaying) ? "waveform" : "play.fill")
                        .font(.system(size: compactMode ? 15 : 17, weight: .semibold))
                        .foregroundColor(AppBrand.accentPrimary)
                        .frame(width: compactMode ? 36 : 42, height: compactMode ? 36 : 42)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Hemen Çal")

                // Vertical 3-dots menu
                Menu {
                    Button {
                        onPlayNow()
                    } label: {
                        Label("Hemen Çal", systemImage: "play.fill")
                    }
                    Button {
                        onAddToQueue()
                    } label: {
                        Label("Sıraya Al", systemImage: "text.append")
                    }
                    Button {
                        onPlayNext()
                    } label: {
                        Label("Sıradaki Yap", systemImage: "text.line.first.and.arrowtriangle.forward")
                    }
                    Button {
                        onAddToPlaylist()
                    } label: {
                        Label("Listeye Ekle", systemImage: "text.badge.plus")
                    }
                    if let onToggleSelect, !selectionMode {
                        Button {
                            onToggleSelect()
                        } label: {
                            Label("Seç", systemImage: "checkmark.circle")
                        }
                    }
                    if let removeLabel, let onRemove {
                        Divider()
                        Button(role: .destructive) {
                            onRemove()
                        } label: {
                            Label(removeLabel, systemImage: "trash")
                        }
                    }
                } label: {
                    Image(systemName: "ellipsis")
                        .rotationEffect(.degrees(90))
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundColor(UlcTheme.textSecondary)
                        .frame(width: compactMode ? 34 : 40, height: compactMode ? 36 : 42)
                }
                .accessibilityLabel("Seçenekler")
            }
            .padding(.leading, selectionMode ? 6 : (isRecentlyPlayed ? 16 : 12))
            .padding(.trailing, 4)
            .padding(.vertical, compactMode ? 4 : 8)
            .frame(minHeight: compactMode ? 44 : 54)

            if isRecentlyPlayed {
                Text("*")
                    .font(.system(size: 16, weight: .heavy))
                    .foregroundColor(AppBrand.accentSecondary)
                    .padding(.leading, 6)
                    .padding(.top, 2)
                    .allowsHitTesting(false)
            }
        }
        .background(
            RoundedRectangle(cornerRadius: compactMode ? 10 : 14, style: .continuous)
                .fill(rowBackground)
        )
        .contentShape(Rectangle())
        .onTapGesture {
            if selectionMode, let onToggleSelect {
                onToggleSelect()
            } else {
                onPlayNow()
            }
        }
    }

    private var cardSubtitle: String {
        var parts = [track.artist, ".\(track.fileExtension)"]
        if !durationText.isEmpty {
            parts.append(durationText)
        } else {
            let mb = UlcFormatters.sizeMB(track.sizeBytes)
            if !mb.isEmpty { parts.append(mb) }
        }
        return parts.joined(separator: " · ")
    }
}
