import SwiftUI
import UIKit

/// A TV or monitor connected to this phone with a cable (USB-C or Lightning to HDMI). iOS would only mirror the
/// pad there; instead this opens the TV page on it, from the app's own server. That page (web/tv/wired.js) draws
/// the game itself, so nothing is encoded or sent over Wi-Fi. AirPlay mirroring gives the same kind of display.
/// Android has the same in ExternalDisplay.java.
@MainActor
enum ExternalDisplay {
    static let page = "/tv?wired"

    static func configuration() -> UISceneConfiguration {
        let config = UISceneConfiguration(name: "External Display", sessionRole: .windowExternalDisplayNonInteractive)
        config.delegateClass = ExternalDisplaySceneDelegate.self
        return config
    }
}

/// iOS 16-26: the system creates this scene when a display is connected (AppDelegate names the class).
/// The fixed Objective-C name is the one in Info.plist.
@objc(ExternalDisplaySceneDelegate)
final class ExternalDisplaySceneDelegate: UIResponder, UIWindowSceneDelegate {
    /// Only one TV page at a time: it draws the whole game
    private static weak var current: ExternalDisplaySceneDelegate?
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard session.role == .windowExternalDisplayNonInteractive, let windowScene = scene as? UIWindowScene else { return }
        Self.current?.close()
        Self.current = self
        // Use the whole panel instead of a smaller picture with a black border; the TV page keeps its own margins
        windowScene.screen.overscanCompensation = .none
        let root = UIHostingController(rootView: ExternalDisplayView())
        root.view.backgroundColor = .black
        let window = UIWindow(windowScene: windowScene)
        window.rootViewController = root
        window.isHidden = false // not the key window: keyboards belong to the pad
        self.window = window
    }

    /// Cable out: the page leaves the relay, so the match pauses
    func sceneDidDisconnect(_ scene: UIScene) { close() }

    private func close() {
        window?.isHidden = true
        window?.rootViewController = nil
        window = nil
    }
}

struct ExternalDisplayView: View {
    @ObservedObject var server = ConsoleServer.shared

    var body: some View {
        ZStack {
            Color.black
            if server.isReady {
                HostWebView(url: URL(string: "http://127.0.0.1:\(ConsoleServer.httpPort)\(ExternalDisplay.page)")!, isPad: false)
            }
        }
        .ignoresSafeArea()
    }
}

/// iOS 27 and later: an app built with the iOS 27 SDK gets the scene only after a view controller of its main window
/// registers a "scene accessory". Called by name, because the cloud build's Xcode 26 does not know these classes yet.
struct ExternalDisplayRegistration: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> UIViewController { Registrar() }
    func updateUIViewController(_ controller: UIViewController, context: Context) {}

    private final class Registrar: UIViewController {
        private var registration: AnyObject?

        override func viewDidLoad() {
            super.viewDidLoad()
            view.isUserInteractionEnabled = false
            view.backgroundColor = .clear
            guard #available(iOS 27.0, *) else { return }
            let make = NSSelectorFromString("externalNonInteractiveSceneAccessoryWithConfiguration:")
            let register = NSSelectorFromString("registerSceneAccessory:")
            guard let type = NSClassFromString("UISceneAccessory") as? NSObject.Type,
                  type.responds(to: make), responds(to: register),
                  let accessory = type.perform(make, with: ExternalDisplay.configuration())?.takeUnretainedValue()
            else { return }
            registration = perform(register, with: accessory)?.takeUnretainedValue()
        }
    }
}
