import Foundation
import WebKit

/// Tells the host page what phone this is, how much memory it has, and if it is hot or saving power right now, so the
/// page can recommend a picture quality (web/host/hardware.js). It goes to this phone's own page only, never over the
/// network. Android has the same in DeviceInfo.java.
@MainActor
final class DeviceInfo: NSObject {
    private weak var webView: WKWebView?

    init(webView: WKWebView) {
        self.webView = webView
        super.init()
        let center = NotificationCenter.default
        for name in [ProcessInfo.thermalStateDidChangeNotification, Notification.Name.NSProcessInfoPowerStateDidChange] {
            center.addObserver(self, selector: #selector(changed), name: name, object: nil)
        }
    }

    /// iOS posts these on another thread
    @objc nonisolated private func changed() { Task { @MainActor [weak self] in self?.tell() } }

    /// "iPhone18,2": the page knows which chip that is
    private static func model() -> String {
        var info = utsname()
        uname(&info)
        return withUnsafeBytes(of: &info.machine) { raw in
            String(decoding: raw.prefix(while: { $0 != 0 }), as: UTF8.self)
        }
    }

    func tell() {
        let process = ProcessInfo.processInfo
        let device: [String: Any] = [
            "model": Self.model(),
            "chip": "",
            "memory": Int(process.physicalMemory / 1_048_576),
            "hot": process.thermalState == .serious || process.thermalState == .critical,
            "saver": process.isLowPowerModeEnabled,
            // This app can ask for the microphone (HostWebView.swift)
            "mic": true,
        ]
        guard let data = try? JSONSerialization.data(withJSONObject: device), let json = String(data: data, encoding: .utf8) else { return }
        webView?.evaluateJavaScript("window.__device=\(json);window.dispatchEvent(new Event('device'))", completionHandler: nil)
    }
}
