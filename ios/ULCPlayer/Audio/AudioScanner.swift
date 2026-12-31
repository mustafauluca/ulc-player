import AVFoundation
import CoreMedia
import Foundation

enum AudioScanner {
    private static let supportedExtensions: Set<String> = ["mp3", "wav"]

    static func appDocumentsURL() -> URL {
        FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
    }

    static func scanFolder(
        at rootURL: URL,
        hiddenFolderNames: Set<String>,
        sourceLabel: String
    ) async -> [AudioTrackItem] {
        let fm = FileManager.default
        let resourceKeys: [URLResourceKey] = [
            .isRegularFileKey,
            .isDirectoryKey,
            .fileSizeKey,
            .nameKey
        ]

        var collected: [URL] = []
        if let enumerator = fm.enumerator(
            at: rootURL,
            includingPropertiesForKeys: resourceKeys,
            options: [.skipsHiddenFiles, .skipsPackageDescendants]
        ) {
            for case let fileURL as URL in enumerator {
                let values = try? fileURL.resourceValues(forKeys: Set(resourceKeys))
                if values?.isDirectory == true {
                    let dirName = fileURL.lastPathComponent
                    if hiddenFolderNames.contains(dirName) {
                        enumerator.skipDescendants()
                    }
                    continue
                }
                guard values?.isRegularFile == true else { continue }
                let ext = fileURL.pathExtension.lowercased()
                guard supportedExtensions.contains(ext) else { continue }
                collected.append(fileURL)
            }
        }

        collected.sort {
            $0.lastPathComponent.localizedStandardCompare($1.lastPathComponent) == .orderedAscending
        }

        var items: [AudioTrackItem] = []
        items.reserveCapacity(collected.count)

        for fileURL in collected {
            let values = try? fileURL.resourceValues(forKeys: [.fileSizeKey])
            let sizeBytes = Int64(values?.fileSize ?? 0)
            let parentName = fileURL.deletingLastPathComponent().lastPathComponent
            if hiddenFolderNames.contains(parentName) { continue }

            let ext = fileURL.pathExtension.lowercased()
            let title = fileURL.deletingPathExtension().lastPathComponent
            let durationSec = await loadDuration(for: fileURL)

            items.append(
                AudioTrackItem(
                    id: "\(sourceLabel)::\(fileURL.path)",
                    urlString: fileURL.absoluteString,
                    title: title.isEmpty ? fileURL.lastPathComponent : title,
                    artist: parentName.isEmpty ? "Cihaz Müzikleri" : parentName,
                    folderName: parentName.isEmpty ? rootURL.lastPathComponent : parentName,
                    fileExtension: ext,
                    durationSec: durationSec,
                    sizeBytes: sizeBytes,
                    source: sourceLabel
                )
            )
        }

        return items
    }

    static func groupByFolder(_ tracks: [AudioTrackItem]) -> [AudioFolderGroup] {
        let grouped = Dictionary(grouping: tracks, by: { $0.folderName })
        return grouped
            .map { AudioFolderGroup(folderName: $0.key, tracks: $0.value) }
            .sorted {
                $0.folderName.localizedStandardCompare($1.folderName) == .orderedAscending
            }
    }

    private static func loadDuration(for url: URL) async -> Double {
        let asset = AVURLAsset(url: url)
        guard let cmTime = try? await asset.load(.duration) else { return 0 }
        let sec = CMTimeGetSeconds(cmTime)
        return (sec.isFinite && sec > 0) ? sec : 0
    }
}
