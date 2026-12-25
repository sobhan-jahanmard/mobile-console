import Foundation
import Network

/// Manages the two local servers: HTTP (files) on 8080 and the WebSocket relay on 8081.
/// Same behavior as scripts/dev-host.mjs.
final class ConsoleServer: ObservableObject {
    static let shared = ConsoleServer()
    static let httpPort: UInt16 = 8080
    static let wsPort: UInt16 = 8081

    /// True from the first time both servers run. It stays true during a later restart: the pages connect again by
    /// themselves, and taking the web view away would throw the player out of the match.
    @Published var isReady = false
    @Published var error: String?

    private let queue = DispatchQueue(label: "consolak.net", qos: .userInteractive)
    private var http: HTTPServer?
    /// The files of the pages, made once: going back from an update that does not work happens at the start of the app
    private(set) var content: ContentStore?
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
        let content = self.content ?? ContentStore(root: root, dir: ContentStore.folder())
        self.content = content
        failed = false
        httpReady = false
        wsReady = false

        let h = HTTPServer(port: Self.httpPort, content: content, queue: queue) { Self.infoJSON(batch: content.batch()) }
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
            if isReady { retrySoon() }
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
            DispatchQueue.main.async { self.error = nil }
            // Give the ports a moment to be released
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { self.start() }
        }
    }

    /// Back in front. iOS may have closed the listening sockets while the app was suspended (looking up the Wi-Fi
    /// settings is enough) without a word to the listeners: everything looks fine, but no TV or phone can connect.
    /// So knock on both ports, and open them again if nobody answers.
    func checkAfterBackground() {
        guard http != nil, !failed else { restartIfNeeded(); return }
        let group = DispatchGroup()
        var alive = true
        for port in [Self.httpPort, Self.wsPort] {
            group.enter()
            knock(port) { ok in
                if !ok { alive = false }
                group.leave()
            }
        }
        group.notify(queue: .main) { [weak self] in
            if !alive { self?.restartIfNeeded(force: true) }
        }
    }

    private func knock(_ port: UInt16, done: @escaping (Bool) -> Void) {
        let conn = NWConnection(host: "127.0.0.1", port: NWEndpoint.Port(rawValue: port)!, using: .tcp)
        var finished = false
        let finish: (Bool) -> Void = { ok in
            guard !finished else { return }
            finished = true
            conn.cancel()
            done(ok)
        }
        conn.stateUpdateHandler = { state in
            switch state {
            case .ready: finish(true)
            case .failed, .waiting: finish(false)
            default: break
            }
        }
        conn.start(queue: queue)
        queue.asyncAfter(deadline: .now() + 1.5) { finish(false) }
    }

    private func retrySoon() {
        DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [weak self] in self?.restartIfNeeded() }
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
                if self.isReady { self.retrySoon() }
            }
            return
        case .cancelled:
            if isHTTP { httpReady = false } else { wsReady = false }
        default:
            break
        }
        let ready = httpReady && wsReady
        DispatchQueue.main.async {
            if ready {
                self.error = nil
                self.isReady = true
            }
        }
    }

    static func infoJSON(batch: String) -> Data {
        let info: [String: Any] = [
            "ip": NetUtil.lanIPv4() ?? "127.0.0.1",
            "httpPort": Int(httpPort),
            "wsPort": Int(wsPort),
            "platform": "ios",
            // A TV or a pad with pages from before an update sees here that it has to load them again (web/shared/net.js)
            "batch": batch,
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
            let ip = String(cString: host)
            // Not reachable from the TV: this phone itself, no address given yet, mobile data and VPN
            let outside = ["lo", "pdp_ip", "utun", "ipsec", "awdl", "llw"].contains { name.hasPrefix($0) }
            if rc == 0, !outside, !ip.hasPrefix("169.254.") { found[name] = ip }
        }
        for name in ["en0", "bridge100", "en1", "en2"] {
            if let ip = found[name] { return ip }
        }
        return found.first(where: { !$0.value.hasPrefix("127.") })?.value
    }
}
