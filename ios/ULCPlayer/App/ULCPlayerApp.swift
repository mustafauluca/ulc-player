import SwiftUI
import UIKit

final class UlcAppDelegate: NSObject, UIApplicationDelegate {
    static var orientationLock: UIInterfaceOrientationMask =
        PlayerPersistence.shared.loadRotationLockedSync() ? .portrait : .allButUpsideDown

    func application(
        _ application: UIApplication,
        supportedInterfaceOrientationsFor window: UIWindow?
    ) -> UIInterfaceOrientationMask {
        Self.orientationLock
    }

    static func applyRotationLock(_ locked: Bool) {
        PlayerPersistence.shared.saveRotationLockedSync(locked)
        let mask: UIInterfaceOrientationMask = locked ? .portrait : .allButUpsideDown
        orientationLock = mask

        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        for scene in scenes {
            if #available(iOS 16.0, *) {
                scene.requestGeometryUpdate(.iOS(interfaceOrientations: mask)) { _ in }
                for window in scene.windows {
                    window.rootViewController?.setNeedsUpdateOfSupportedInterfaceOrientations()
                }
            } else {
                UIViewController.attemptRotationToDeviceOrientation()
            }
        }
    }
}

@main
struct ULCPlayerApp: App {
    @UIApplicationDelegateAdaptor(UlcAppDelegate.self) private var appDelegate
    @StateObject private var engine = DualDeckAudioEngine()

    var body: some Scene {
        WindowGroup {
            MainTabView()
                .environmentObject(engine)
                .preferredColorScheme(.dark)
                .onAppear {
                    UlcAppDelegate.applyRotationLock(engine.settings.rotationLocked)
                }
        }
    }
}
