import XCTest
@testable import ULCPlayer

final class CrossfadePlannerTests: XCTestCase {
    func testSmartModeEnablesEqualPowerCrossfade() {
        let decision = CrossfadePlanner.plan(
            mode: .smart,
            requestedSec: 6,
            trackDurationSec: 180,
            queueCount: 5
        )
        XCTAssertTrue(decision.shouldCrossfade)
        XCTAssertEqual(decision.effectiveDurationSec, 6, accuracy: 0.01)
        XCTAssertEqual(decision.triggerRemainingSec, 6, accuracy: 0.01)
    }

    func testShortTrackClampsCrossfadeDuration() {
        let decision = CrossfadePlanner.plan(
            mode: .normal,
            requestedSec: 12,
            trackDurationSec: 10,
            queueCount: 2
        )
        XCTAssertTrue(decision.shouldCrossfade)
        XCTAssertEqual(decision.effectiveDurationSec, 4.5, accuracy: 0.01)
    }

    func testOffModeDisablesCrossfade() {
        let decision = CrossfadePlanner.plan(
            mode: .off,
            requestedSec: 5,
            trackDurationSec: 200,
            queueCount: 4
        )
        XCTAssertFalse(decision.shouldCrossfade)
    }

    func testEqualPowerGainsEndpoints() {
        let start = CrossfadePlanner.gains(progress: 0.0, mode: .smart)
        XCTAssertEqual(start.0, 1.0, accuracy: 0.001)
        XCTAssertEqual(start.1, 0.0, accuracy: 0.001)

        let end = CrossfadePlanner.gains(progress: 1.0, mode: .smart)
        XCTAssertEqual(end.0, 0.0, accuracy: 0.001)
        XCTAssertEqual(end.1, 1.0, accuracy: 0.001)
    }

    func testHistoryStorePrunesOlderThan24HoursAndFiltersByHours() {
        let nowMs: Double = 100 * 3_600_000.0
        let t1 = AudioTrackItem(id: "1", urlString: "file:///a.mp3", title: "A", artist: "X", folderName: "F", fileExtension: "mp3", durationSec: 120, sizeBytes: 100, source: "Documents")
        let t2 = AudioTrackItem(id: "2", urlString: "file:///b.mp3", title: "B", artist: "X", folderName: "F", fileExtension: "mp3", durationSec: 120, sizeBytes: 100, source: "Documents")
        let t3 = AudioTrackItem(id: "3", urlString: "file:///c.mp3", title: "C", artist: "X", folderName: "F", fileExtension: "mp3", durationSec: 120, sizeBytes: 100, source: "Documents")

        let entries = [
            HistoryEntry(track: t1, playedAtMs: nowMs - 2 * 3_600_000.0),   // 2h ago
            HistoryEntry(track: t2, playedAtMs: nowMs - 10 * 3_600_000.0),  // 10h ago
            HistoryEntry(track: t3, playedAtMs: nowMs - 30 * 3_600_000.0)   // 30h ago (pruned)
        ]

        let pruned = HistoryStore.pruneTo24h(entries, nowMs: nowMs)
        XCTAssertEqual(pruned.map { $0.track.id }, ["1", "2"])

        let last6h = HistoryStore.filterByHours(pruned, hours: 6, nowMs: nowMs)
        XCTAssertEqual(last6h.map { $0.track.id }, ["1"])

        let last12h = HistoryStore.filterByHours(pruned, hours: 12, nowMs: nowMs)
        XCTAssertEqual(last12h.map { $0.track.id }, ["1", "2"])
    }
}
