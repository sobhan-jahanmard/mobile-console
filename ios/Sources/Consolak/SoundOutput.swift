import AVFoundation
import UIKit
import WebKit

/// Tells the host page if the cable to the TV carries sound. With a monitor that has no sound, iOS keeps the
/// phone's speaker as the output; then the host page plays the game's sound instead of the TV page
/// (web/host/host.js). Android has the same in SoundOutput.java.
@MainActor
final class SoundOutput: NSObject {
    private weak var webView: WKWebView?

    init(webView: WKWebView) {
        self.webView = webView
        super.init()
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(changed), name: AVAudioSession.routeChangeNotification, object: nil)
        // The sound output can appear a little after the display does
        for name in [UIScene.willConnectNotification, UIScene.didDisconnectNotification, UIApplication.didBecomeActiveNotification] {
            center.addObserver(self, selector: #selector(changed), name: name, object: nil)
        }
    }

    /// iOS posts route changes on another thread
    @objc nonisolated private func changed() {
        for delay in [0.1, 1.5, 4.0] {
            Task { @MainActor [weak self] in
                try? await Task.sleep(nanoseconds: UInt64(delay * 1_000_000_000))
                self?.tell()
            }
        }
    }

    func tell() {
        let ports: [AVAudioSession.Port] = [.HDMI, .displayPort, .airPlay]
        let cable = AVAudioSession.sharedInstance().currentRoute.outputs.contains { ports.contains($0.portType) }
        webView?.evaluateJavaScript("window.__cableSound=\(cable);window.dispatchEvent(new Event('cablesound'))", completionHandler: nil)
    }
}
