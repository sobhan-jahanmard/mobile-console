import Foundation
import Network

/// A very small HTTP server: serves the files of the pages (ContentStore), plus /api/info and /api/content.
final class HTTPServer {
    private let port: UInt16
    private let content: ContentStore
    private let queue: DispatchQueue
    private let infoProvider: () -> Data
    private var listener: NWListener?
    var onState: ((NWListener.State) -> Void)?

    private static let routes: [String: String] = [
        "/": "/c/index.html",
        "/c": "/c/index.html",
        "/tv": "/tv/index.html",
        "/host": "/host/index.html",
    ]

    private static let mime: [String: String] = [
        "html": "text/html; charset=utf-8",
        "js": "text/javascript; charset=utf-8",
        "mjs": "text/javascript; charset=utf-8",
        "css": "text/css; charset=utf-8",
        "json": "application/json; charset=utf-8",
        "svg": "image/svg+xml",
        "png": "image/png",
        "jpg": "image/jpeg",
        "webp": "image/webp",
        "mp3": "audio/mpeg",
        "ogg": "audio/ogg",
        "wav": "audio/wav",
        "woff2": "font/woff2",
    ]

    init(port: UInt16, content: ContentStore, queue: DispatchQueue, infoProvider: @escaping () -> Data) {
        self.port = port
        self.content = content
        self.queue = queue
        self.infoProvider = infoProvider
    }

    func start() throws {
        let params = NWParameters.tcp
        params.allowLocalEndpointReuse = true
        let l = try NWListener(using: params, on: NWEndpoint.Port(rawValue: port)!)
        l.stateUpdateHandler = { [weak self] state in self?.onState?(state) }
        l.newConnectionHandler = { [weak self] conn in self?.accept(conn) }
        l.start(queue: queue)
        listener = l
    }

    func stop() {
        listener?.cancel()
        listener = nil
    }

    private func accept(_ conn: NWConnection) {
        conn.start(queue: queue)
        receive(conn, buffer: Data())
    }

    private func receive(_ conn: NWConnection, buffer: Data) {
        conn.receive(minimumIncompleteLength: 1, maximumLength: 16384) { [weak self] data, _, isComplete, error in
            guard let self = self else { conn.cancel(); return }
            var buf = buffer
            if let data = data { buf.append(data) }
            if let end = buf.range(of: Data("\r\n\r\n".utf8)) {
                let head = String(decoding: buf[buf.startIndex..<end.lowerBound], as: UTF8.self)
                self.respond(conn, head: head)
                return
            }
            if error != nil || isComplete || buf.count > 65536 {
                conn.cancel()
                return
            }
            self.receive(conn, buffer: buf)
        }
    }

    private func respond(_ conn: NWConnection, head: String) {
        let requestLine = head.components(separatedBy: "\r\n").first ?? ""
        let parts = requestLine.components(separatedBy: " ")
        guard parts.count >= 2, parts[0] == "GET" || parts[0] == "HEAD" else {
            send(conn, status: "405 Method Not Allowed", type: "text/plain", body: Data("405".utf8))
            return
        }

        var path = parts[1]
        if let q = path.firstIndex(of: "?") { path = String(path[..<q]) }
        path = path.removingPercentEncoding ?? path

        if path == "/api/info" {
            send(conn, status: "200 OK", type: "application/json; charset=utf-8", body: infoProvider())
            return
        }
        if path == "/api/content" {
            send(conn, status: "200 OK", type: "application/json; charset=utf-8", body: content.status())
            return
        }
        if let mapped = Self.routes[path] {
            path = mapped
        } else if path.hasSuffix("/") {
            path += "index.html"
        }
        guard !path.contains(".."), path.hasPrefix("/") else {
            send(conn, status: "403 Forbidden", type: "text/plain", body: Data("403".utf8))
            return
        }

        guard let data = content.open(String(path.dropFirst())) else {
            send(conn, status: "404 Not Found", type: "text/plain", body: Data("404".utf8))
            return
        }
        let type = Self.mime[(path as NSString).pathExtension.lowercased()] ?? "application/octet-stream"
        send(conn, status: "200 OK", type: type, body: parts[0] == "HEAD" ? Data() : data)
    }

    private func send(_ conn: NWConnection, status: String, type: String, body: Data) {
        let header = "HTTP/1.1 \(status)\r\n"
            + "Content-Type: \(type)\r\n"
            + "Content-Length: \(body.count)\r\n"
            + "Cache-Control: no-store\r\n"
            + "Connection: close\r\n\r\n"
        var out = Data(header.utf8)
        out.append(body)
        conn.send(content: out, completion: .contentProcessed { _ in
            conn.cancel()
        })
    }
}
