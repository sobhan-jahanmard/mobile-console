import SwiftUI
import UIKit
import WebKit

/// The host UI (shared menu state, game loop, host controller) runs as a web page from the app's own local server.
/// isPad: false is the TV page on a connected display (ExternalDisplay.swift).
struct HostWebView: UIViewRepresentable {
    let url: URL
    var isPad = true

    func makeCoordinator() -> Coordinator {
        Coordinator(haptics: isPad ? Haptics() : nil, recovery: isPad ? URL(string: url.absoluteString + "?recovered") : nil)
    }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        // Bridge for vibration: window.webkit.messageHandlers.haptic.postMessage(pattern)
        // and on a gamepad: window.webkit.messageHandlers.rumble.postMessage({id, pattern})
        if isPad {
            config.userContentController.add(context.coordinator, name: "haptic")
            config.userContentController.add(context.coordinator, name: "rumble")
            // The phone's share sheet with a text: window.webkit.messageHandlers.share.postMessage(text)
            config.userContentController.add(context.coordinator, name: "share")
            // Updates of the pages: window.webkit.messageHandlers.content.postMessage(json) (ContentStore.command)
            config.userContentController.add(context.coordinator, name: "content")
        }

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.isOpaque = false
        webView.backgroundColor = .black
        webView.scrollView.backgroundColor = .black
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.navigationDelegate = context.coordinator
        if #available(iOS 16.4, *) {
            webView.isInspectable = true
        }
        if isPad {
            webView.uiDelegate = context.coordinator
            context.coordinator.sound = SoundOutput(webView: webView)
            context.coordinator.device = DeviceInfo(webView: webView)
            context.coordinator.gamepads = Gamepads(webView: webView)
        }
        webView.load(URLRequest(url: url))
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {}

    // Leave the relay at once when the view goes away (cable pulled), not when iOS gets around to freeing the page
    static func dismantleUIView(_ webView: WKWebView, coordinator: Coordinator) {
        webView.navigationDelegate = nil
        webView.loadHTMLString("", baseURL: nil)
    }

    final class Coordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
        private let haptics: Haptics?
        private let recovery: URL?
        var sound: SoundOutput?
        var device: DeviceInfo?
        var gamepads: Gamepads?

        init(haptics: Haptics?, recovery: URL?) {
            self.haptics = haptics
            self.recovery = recovery
            super.init()
        }

        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            if message.name == "rumble", let body = message.body as? [String: Any],
               let id = body["id"] as? Int, let pattern = body["pattern"] as? [[Double]] {
                gamepads?.rumble(id, pattern)
                return
            }
            if message.name == "share", let text = message.body as? String {
                share(text, from: message.webView)
                return
            }
            if message.name == "content", let json = message.body as? String {
                ConsoleServer.shared.content?.command(json)
                return
            }
            guard message.name == "haptic", let pattern = message.body as? [[Double]] else { return }
            haptics?.play(pattern)
        }

        private func share(_ text: String, from webView: WKWebView?) {
            guard let webView = webView, let root = webView.window?.rootViewController,
                  root.presentedViewController == nil else { return }
            let sheet = UIActivityViewController(activityItems: [text], applicationActivities: nil)
            // The iPad shows it as a bubble and needs to know where
            sheet.popoverPresentationController?.sourceView = webView
            sheet.popoverPresentationController?.sourceRect = CGRect(x: webView.bounds.midX, y: webView.bounds.maxY - 40, width: 1, height: 1)
            root.present(sheet, animated: true)
        }

        // The microphone for voice chat in an online match (web/host/voice.js). iOS itself asks the player the first time; without
        // this the page would ask again every time. Only the app's own page gets it. The same as Microphone.java.
        func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo,
                     type: WKMediaCaptureType, decisionHandler: @escaping @MainActor (WKPermissionDecision) -> Void) {
            decisionHandler(type == .microphone && origin.host == "127.0.0.1" ? .grant : .deny)
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            sound?.tell()
            device?.tell()
            gamepads?.tell(again: true)
        }

        // If iOS ends the web page's process (out of memory), open it again. "?recovered" tells the host page to go back to
        // the match it was in (web/host/recover.js). The same as onRenderProcessGone in MainActivity.java.
        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            if let recovery = recovery { webView.load(URLRequest(url: recovery)) } else { webView.reload() }
        }

        // If the page loads before the server is ready, try again
        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { webView.reload() }
        }
    }
}
