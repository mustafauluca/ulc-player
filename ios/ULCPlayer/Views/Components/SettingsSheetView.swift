import SwiftUI

struct SettingsSheetView: View {
    @EnvironmentObject private var engine: DualDeckAudioEngine
    @Environment(\.dismiss) private var dismiss

    @State private var showFolderPicker = false

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    HStack {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(engine.selectedFolderURL?.lastPathComponent ?? "Klasör seçilmedi")
                                .foregroundColor(UlcTheme.textPrimary)
                                .font(.system(size: 14, weight: .semibold))
                            Text("\(engine.folderTabTracks.count) .mp3 / .wav parça bulundu")
                                .foregroundColor(UlcTheme.textSecondary)
                                .font(.system(size: 12))
                        }
                        Spacer()
                        Button("Seç") {
                            showFolderPicker = true
                        }
                        .foregroundColor(AppBrand.accentPrimary)
                        .font(.system(size: 14, weight: .semibold))
                    }
                    .listRowBackground(UlcTheme.card)

                    if engine.selectedFolderURL != nil {
                        Button(role: .destructive) {
                            engine.clearFolderSelection()
                        } label: {
                            Text("Seçili Klasörü Temizle")
                        }
                        .listRowBackground(UlcTheme.card)
                    }
                } header: {
                    Text("Varsayılan Müzik Klasörü")
                        .foregroundColor(UlcTheme.textSecondary)
                }

                Section {
                    Picker("Geçiş Modu", selection: Binding(
                        get: { engine.settings.transitionMode },
                        set: { mode in engine.updateSettings { $0.transitionMode = mode } }
                    )) {
                        ForEach(TransitionMode.allCases) { mode in
                            Text(mode.displayName).tag(mode)
                        }
                    }
                    .pickerStyle(.segmented)
                    .listRowBackground(UlcTheme.card)

                    VStack(alignment: .leading, spacing: 6) {
                        HStack {
                            Text("Crossfade Süresi")
                                .foregroundColor(UlcTheme.textPrimary)
                            Spacer()
                            Text("\(engine.settings.crossfadeSec) sn")
                                .foregroundColor(AppBrand.accentPrimary)
                                .font(.system(size: 13, weight: .semibold, design: .monospaced))
                        }
                        Slider(
                            value: Binding(
                                get: { Double(engine.settings.crossfadeSec) },
                                set: { v in engine.updateSettings { $0.crossfadeSec = Int(v.rounded()) } }
                            ),
                            in: 1...12,
                            step: 1
                        )
                        .tint(AppBrand.accentPrimary)
                    }
                    .listRowBackground(UlcTheme.card)

                    CrossfadeCurveView(mode: engine.settings.transitionMode)
                        .frame(height: 56)
                        .listRowBackground(UlcTheme.card)
                } header: {
                    Text("Crossfade ve Geçiş")
                        .foregroundColor(UlcTheme.textSecondary)
                }

                Section {
                    Toggle("BPM eşleştirme (öncelikli)", isOn: binding(\.matchBpm))
                        .tint(AppBrand.accentPrimary)
                        .listRowBackground(UlcTheme.card)
                    Toggle("Fade-out öncesi geçiş", isOn: binding(\.avoidFadeOut))
                        .tint(AppBrand.accentPrimary)
                        .listRowBackground(UlcTheme.card)
                    Toggle("Sessiz baş/son atla", isOn: binding(\.skipSilence))
                        .tint(AppBrand.accentPrimary)
                        .listRowBackground(UlcTheme.card)
                    Toggle("Arka planda çalma", isOn: binding(\.backgroundPlayback))
                        .tint(AppBrand.accentPrimary)
                        .listRowBackground(UlcTheme.card)
                    Toggle("Kompakt liste görünümü", isOn: binding(\.compactListView))
                        .tint(AppBrand.accentPrimary)
                        .listRowBackground(UlcTheme.card)
                    Toggle("Ekran yönünü kilitle (Dikey)", isOn: Binding(
                        get: { engine.settings.rotationLocked },
                        set: { locked in
                            engine.updateSettings { $0.rotationLocked = locked }
                            UlcAppDelegate.applyRotationLock(locked)
                        }
                    ))
                    .tint(AppBrand.accentPrimary)
                    .listRowBackground(UlcTheme.card)
                } header: {
                    Text("Oynatma ve Görünüm")
                        .foregroundColor(UlcTheme.textSecondary)
                }

                Section {
                    Picker("Süre", selection: Binding(
                        get: { engine.settings.historyHours },
                        set: { hrs in engine.updateSettings { $0.historyHours = hrs } }
                    )) {
                        Text("6 saat").tag(6)
                        Text("12 saat").tag(12)
                        Text("24 saat").tag(24)
                    }
                    .pickerStyle(.segmented)
                    .listRowBackground(UlcTheme.card)
                } header: {
                    Text("Çalma Arşivi (* işareti süresi)")
                        .foregroundColor(UlcTheme.textSecondary)
                }

                Section {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("\(AppBrand.appName) · Sürüm \(AppBrand.version)")
                            .foregroundColor(UlcTheme.textPrimary)
                            .font(.system(size: 13, weight: .semibold))
                        Text("Mustafa ULUCA · ulcbilisim.com.tr")
                            .foregroundColor(UlcTheme.textSecondary)
                            .font(.system(size: 12))
                    }
                    .listRowBackground(UlcTheme.card)
                }
            }
            .scrollContentBackground(.hidden)
            .background(UlcTheme.background)
            .navigationTitle("Ayarlar")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Tamam") { dismiss() }
                        .foregroundColor(AppBrand.accentPrimary)
                        .fontWeight(.semibold)
                }
            }
            .sheet(isPresented: $showFolderPicker) {
                FolderPicker { url in
                    engine.setFolderSelection(url)
                }
            }
        }
    }

    private func binding(_ keyPath: WritableKeyPath<PlayerSettings, Bool>) -> Binding<Bool> {
        Binding(
            get: { engine.settings[keyPath: keyPath] },
            set: { val in engine.updateSettings { $0[keyPath: keyPath] = val } }
        )
    }
}
