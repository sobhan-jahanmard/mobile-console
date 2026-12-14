import Foundation
import Network

/// Manages the two local servers: HTTP (files) on 8080 and the WebSocket relay on 8081.
/// Same behavior as server/dev-host.mjs.
final class ConsoleServer: ObservableObject {
    static let shared = ConsoleServer()
    static let httpPort: UInt16 = 8080
    static let wsPort: UInt16 = 8081

    @Published var isReady = false
    @Published var error: String?

    private let queue = DispatchQueue(label: "mobileconsole.net", qos: .userInteractive)
    private var http: HTTPServer?
    private var relay: RelayServer?
    private var httpReady = false
    private var wsReady = false
    private var failed = false

    func start() {
        guard http == nil else { return }
        guard let root = Bundle.main.url(forResource: "web", withExtension: nil) else {
            error = "web folder is missing from the app bundle (did you run npm run sync:ios?)"
            return
        }
        failed = false
        httpReady = false
        wsReady = false

        let h = HTTPServer(port: Self.httpPort, root: root, queue: queue) { Self.infoJSON() }
        let r = RelayServer(port: Self.wsPort, queue: queue)
        h.onState = { [weak self] state in self?.listenerChanged(isHTTP: true, state: state) }
        r.onState = { [weak self] state in self?.listenerChanged(isHTTP: false, state: state) }
        do {
            try h.start()
            try r.start()
        } catch {
            h.stop()
            r.stop()
            self.error = "\(error)"
            return
        }
        http = h
        relay = r
    }

    func stop() {
        http?.stop()
        relay?.stop()
        http = nil
        relay = nil
    }

    func restartIfNeeded(force: Bool = false) {
        if force || failed || http == nil {
            stop()
            DispatchQueue.main.async {
                self.error = nil
                self.isReady = false
            }
            // Give the ports a moment to be released
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { self.start() }
        }
    }

    private func listenerChanged(isHTTP: Bool, state: NWListener.State) {
        switch state {
        case .ready:
            if isHTTP { httpReady = true } else { wsReady = true }
        case .failed(let err):
            failed = true
            let message = "\(isHTTP ? "HTTP" : "WebSocket") listener: \(err)"
            DispatchQueue.main.async {
                self.error = message
                self.isReady = false
            }
            return
        case .cancelled:
            if isHTTP { httpReady = false } else { wsReady = false }
        default:
            break
        }
        let ready = httpReady && wsReady
        DispatchQueue.main.async {
            if ready { self.error = nil }
            self.isReady = ready
        }
    }

    static func infoJSON() -> Data {
        let info: [String: Any] = [
            "ip": NetUtil.lanIPv4() ?? "127.0.0.1",
            "httpPort": Int(httpPort),
            "wsPort": Int(wsPort),
            "platform": "ios",
        ]
        return (try? JSONSerialization.data(withJSONObject: info)) ?? Data("{}".utf8)
    }
}

enum NetUtil {
    /// The phone's IPv4 address on Wi-Fi (en0) or Personal Hotspot (bridge100).
    static func lanIPv4() -> String? {
        var ifaddr: UnsafeMutablePointer<ifaddrs>?
        guard getifaddrs(&ifaddr) == 0, let first = ifaddr else { return nil }
        defer { freeifaddrs(ifaddr) }

        var found: [String: String] = [:]
        for ptr in sequence(first: first, next: { $0.pointee.ifa_next }) {
            let ifa = ptr.pointee
            guard let addr = ifa.ifa_addr, addr.pointee.sa_family == UInt8(AF_INET) else { continue }
            let name = String(cString: ifa.ifa_name)
            var host = [CChar](repeating: 0, count: Int(NI_MAXHOST))
            let rc = getnameinfo(addr, socklen_t(addr.pointee.sa_len), &host, socklen_t(host.count), nil, 0, NI_NUMERICHOST)
            if rc == 0 { found[name] = String(cString: host) }
        }
        for name in ["en0", "bridge100", "en1", "en2"] {
            if let ip = found[name] { return ip }
        }
        return found.first(where: { !$0.value.hasPrefix("127.") && !$0.value.hasPrefix("169.254.") })?.value
    }
}
