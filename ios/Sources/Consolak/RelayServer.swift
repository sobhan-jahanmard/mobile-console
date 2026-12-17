import Foundation
import Network

/// WebSocket relay between the host page (inside the app's WKWebView) and the TV/controllers.
/// The protocol matches scripts/dev-host.mjs:
///   client → server:  {t:'hello', role:'host'|'tv'|'ctrl', name, deviceId}
///   server → client:  {t:'welcome', id, hasHost}
///   server → host:    {t:'join', id, role, name, deviceId} / {t:'leave', id}
///   non-host → host:  any message, wrapped as {t:'from', from:id, msg}
///   host → server:    {t:'to', to: id | 'tv' | 'ctrl' | 'all', msg}
///   when the host leaves: {t:'hostgone'} to everyone
final class RelayServer {
    final class Client {
        let id: Int
        let conn: NWConnection
        let isLocal: Bool
        var role = ""
        var name = ""
        var deviceId = ""

        init(id: Int, conn: NWConnection, isLocal: Bool) {
            self.id = id
            self.conn = conn
            self.isLocal = isLocal
        }
    }

    private let port: UInt16
    private let queue: DispatchQueue
    private var listener: NWListener?
    private var clients: [Int: Client] = [:]
    private var nextId = 1
    private var hostId: Int?
    var onState: ((NWListener.State) -> Void)?

    init(port: UInt16, queue: DispatchQueue) {
        self.port = port
        self.queue = queue
    }

    func start() throws {
        let params = NWParameters.tcp
        params.allowLocalEndpointReuse = true
        if let tcp = params.defaultProtocolStack.transportProtocol as? NWProtocolTCP.Options {
            tcp.noDelay = true // send small messages immediately (no Nagle batching)
        }
        let ws = NWProtocolWebSocket.Options()
        ws.autoReplyPing = true
        params.defaultProtocolStack.applicationProtocols.insert(ws, at: 0)

        let l = try NWListener(using: params, on: NWEndpoint.Port(rawValue: port)!)
        l.stateUpdateHandler = { [weak self] state in self?.onState?(state) }
        l.newConnectionHandler = { [weak self] conn in self?.accept(conn) }
        l.start(queue: queue)
        listener = l
    }

    func stop() {
        listener?.cancel()
        listener = nil
        for c in clients.values { c.conn.cancel() }
        clients.removeAll()
        hostId = nil
    }

    // MARK: - Connections

    private func accept(_ conn: NWConnection) {
        let id = nextId
        nextId += 1
        let client = Client(id: id, conn: conn, isLocal: Self.isLoopback(conn.endpoint))
        clients[id] = client
        conn.stateUpdateHandler = { [weak self] state in
            switch state {
            case .failed, .cancelled:
                self?.drop(id)
            default:
                break
            }
        }
        conn.start(queue: queue)
        receive(client)
    }

    private func receive(_ client: Client) {
        client.conn.receiveMessage { [weak self] data, context, _, error in
            guard let self = self else { return }
            if error != nil {
                self.drop(client.id)
                client.conn.cancel()
                return
            }
            if let meta = context?.protocolMetadata(definition: NWProtocolWebSocket.definition) as? NWProtocolWebSocket.Metadata,
               meta.opcode == .close {
                self.drop(client.id)
                client.conn.cancel()
                return
            }
            if let data = data, !data.isEmpty {
                self.handle(client, data)
            }
            if self.clients[client.id] != nil {
                self.receive(client)
            }
        }
    }

    private func drop(_ id: Int) {
        guard let client = clients.removeValue(forKey: id) else { return }
        if id == hostId {
            hostId = nil
            for other in clients.values { send(other, ["t": "hostgone"]) }
        } else if !client.role.isEmpty, let host = currentHost() {
            send(host, ["t": "leave", "id": id])
        }
    }

    // MARK: - Messages

    private func handle(_ c: Client, _ data: Data) {
        guard let obj = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
              let t = obj["t"] as? String else { return }

        if c.role.isEmpty {
            guard t == "hello" else { return }
            c.name = obj["name"] as? String ?? ""
            c.deviceId = obj["deviceId"] as? String ?? ""
            let role = obj["role"] as? String ?? "ctrl"

            if role == "host" {
                // Only the app's own WebView (127.0.0.1) may be the host
                guard c.isLocal else {
                    send(c, ["t": "error", "reason": "host-must-be-local"])
                    c.conn.cancel()
                    return
                }
                if let oldId = hostId, let old = clients.removeValue(forKey: oldId) {
                    old.conn.cancel()
                }
                c.role = "host"
                hostId = c.id
                send(c, ["t": "welcome", "id": c.id])
                for other in clients.values where other.id != c.id && !other.role.isEmpty {
                    send(c, joinMessage(other))
                }
            } else {
                c.role = (role == "tv") ? "tv" : "ctrl"
                send(c, ["t": "welcome", "id": c.id, "hasHost": hostId != nil])
                if let host = currentHost() { send(host, joinMessage(c)) }
            }
            return
        }

        if c.role == "host" {
            guard t == "to", let msg = obj["msg"],
                  let payload = try? JSONSerialization.data(withJSONObject: msg) else { return }
            let target = obj["to"]
            for other in clients.values where other.role != "host" && !other.role.isEmpty {
                var match = false
                if let s = target as? String {
                    match = (s == "all" || s == other.role)
                } else if let n = target as? Int {
                    match = (n == other.id)
                }
                if match { sendRaw(other, payload) }
            }
        } else if let host = currentHost() {
            send(host, ["t": "from", "from": c.id, "msg": obj])
        }
    }

    private func currentHost() -> Client? {
        guard let id = hostId else { return nil }
        return clients[id]
    }

    private func joinMessage(_ c: Client) -> [String: Any] {
        ["t": "join", "id": c.id, "role": c.role, "name": c.name, "deviceId": c.deviceId]
    }

    private func send(_ c: Client, _ obj: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: obj) else { return }
        sendRaw(c, data)
    }

    private func sendRaw(_ c: Client, _ data: Data) {
        let meta = NWProtocolWebSocket.Metadata(opcode: .text)
        let context = NWConnection.ContentContext(identifier: "text", metadata: [meta])
        c.conn.send(content: data, contentContext: context, isComplete: true, completion: .idempotent)
    }

    // MARK: - Helpers

    static func isLoopback(_ endpoint: NWEndpoint) -> Bool {
        guard case let .hostPort(host, _) = endpoint else { return false }
        switch host {
        case .ipv4(let a):
            return a.isLoopback
        case .ipv6(let a):
            return a.isLoopback || (a.asIPv4?.isLoopback ?? false)
        case .name(let n, _):
            return n == "localhost"
        @unknown default:
            return false
        }
    }
}
