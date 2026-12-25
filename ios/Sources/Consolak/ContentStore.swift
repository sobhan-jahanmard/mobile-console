import CryptoKit
import Foundation

/// The files of the pages: those in the app, or newer ones that came as an update. The page decides what to download and when
/// (web/host/updates.js) and says so over the bridge; this class only downloads files, checks them against their hash, keeps
/// them, and serves them instead of the app's own. If a page with new files never says "ready", the next start of the app goes
/// back to the files from before. The same as ContentStore.java and scripts/dev-content.mjs.
final class ContentStore {
    /// What the pages can expect from this app: SHELL in scripts/content.mjs
    static let shell = 1

    /// One download: a list of files. A new one takes the place of the one before.
    private final class Job {
        let id: Int
        let session: URLSession
        var tasks: [String: URLSessionDownloadTask] = [:]
        var errors: [String: String] = [:]

        init(id: Int) {
            self.id = id
            let config = URLSessionConfiguration.ephemeral
            config.httpMaximumConnectionsPerHost = 4
            config.timeoutIntervalForRequest = 60
            session = URLSession(configuration: config)
        }
    }

    private let root: URL
    private let store: URL
    private let stateFile: URL
    private let lock = NSLock()
    private var base = ""
    /// { base, using, old, sure, failed: { batch, times } }
    private var state: [String: Any] = [:]
    /// Path as the page asks for it -> hash of the file in the store
    private var files: [String: String] = [:]
    private var job: Job?

    init(root: URL, dir: URL) {
        self.root = root
        store = dir.appendingPathComponent("files", isDirectory: true)
        stateFile = dir.appendingPathComponent("state.json")
        begin()
    }

    /// Where updates are kept: not part of the phone's backup, they can be downloaded again
    static func folder() -> URL {
        let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        var dir = support.appendingPathComponent("content", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try? dir.setResourceValues(values)
        return dir
    }

    private func begin() {
        base = Self.object(root.appendingPathComponent("content.json"))?["batch"] as? String ?? ""
        state = Self.object(stateFile) ?? [:]
        try? FileManager.default.createDirectory(at: store, withIntermediateDirectories: true)
        if state["base"] as? String != base {
            // A new app: what it brings is newer than what was downloaded for the old one
            clear(keep: [])
            state = ["base": base, "sure": true]
        } else if state["sure"] as? Bool != true {
            // The last update never got as far as ready
            let batch = (state["using"] as? [String: Any])?["batch"] as? String ?? ""
            let failed = state["failed"] as? [String: Any]
            let again = (failed?["batch"] as? String) == batch
            let times = again ? (failed?["times"] as? Int ?? 0) : 0
            state["failed"] = ["batch": batch, "times": times + 1] as [String: Any]
            state["using"] = state["old"]
            state["old"] = nil
            state["sure"] = true
        }
        if let wanted = filesOf(state["using"]) {
            files = wanted
        } else {
            state["using"] = nil
        }
        _ = save()
    }

    /// The files of an update, or nil if one of them is not in the store
    private func filesOf(_ using: Any?) -> [String: String]? {
        guard let list = (using as? [String: Any])?["files"] as? [String: String],
              list.values.allSatisfy({ has($0) }) else { return nil }
        return list
    }

    private static func isHash(_ sha: String) -> Bool {
        sha.count == 64 && sha.allSatisfy { "0123456789abcdef".contains($0) }
    }

    private func has(_ sha: String) -> Bool {
        Self.isHash(sha) && FileManager.default.fileExists(atPath: store.appendingPathComponent(sha).path)
    }

    private func names() -> [String] {
        (try? FileManager.default.contentsOfDirectory(atPath: store.path)) ?? []
    }

    private func clear(keep: Set<String>) {
        for name in names() where !keep.contains(name) {
            try? FileManager.default.removeItem(at: store.appendingPathComponent(name))
        }
    }

    private func save() -> Bool {
        guard let data = try? JSONSerialization.data(withJSONObject: state) else { return false }
        return (try? data.write(to: stateFile, options: .atomic)) != nil
    }

    func batch() -> String {
        lock.lock()
        defer { lock.unlock() }
        return (state["using"] as? [String: Any])?["batch"] as? String ?? base
    }

    func open(_ path: String) -> Data? {
        lock.lock()
        let sha = files[path]
        lock.unlock()
        let file = sha.map { store.appendingPathComponent($0) } ?? root.appendingPathComponent(path)
        return try? Data(contentsOf: file)
    }

    /// What the page asks for while it waits: GET /api/content
    func status() -> Data {
        lock.lock()
        defer { lock.unlock() }
        var o: [String: Any] = ["shell": Self.shell, "base": base, "have": names().filter(Self.isHash)]
        o["using"] = state["using"]
        o["failed"] = state["failed"]
        if let job = job {
            o["job"] = job.id
            o["busy"] = job.tasks.mapValues { Int($0.countOfBytesReceived) }
            o["errors"] = job.errors
        }
        return (try? JSONSerialization.data(withJSONObject: o)) ?? Data("{}".utf8)
    }

    /// From the page on this phone, over the bridge: { do: 'fetch', job, files: [[url, sha, size]] }, { do: 'use', using }, { do: 'ready' }
    func command(_ json: String) {
        guard let m = (try? JSONSerialization.jsonObject(with: Data(json.utf8))) as? [String: Any] else { return }
        lock.lock()
        defer { lock.unlock() }
        switch m["do"] as? String {
        case "fetch":
            if let id = m["job"] as? Int, let list = m["files"] as? [[Any]] { fetch(id, list) }
        case "use":
            if let using = m["using"] as? [String: Any] { use(using) }
        case "ready":
            ready()
        default:
            break
        }
    }

    private func use(_ using: [String: Any]) {
        guard using["batch"] is String, let wanted = filesOf(using) else { return }
        let before = state
        if state["sure"] as? Bool == true { state["old"] = state["using"] }
        state["using"] = using
        state["sure"] = false
        guard save() else { state = before; return }
        files = wanted
    }

    private func ready() {
        guard state["sure"] as? Bool != true else { return }
        state["sure"] = true
        state["old"] = nil
        state["failed"] = nil
        if save() { clear(keep: Set(files.values)) }
    }

    private func fetch(_ id: Int, _ list: [[Any]]) {
        job?.session.invalidateAndCancel()
        let mine = Job(id: id)
        job = mine
        for file in list {
            guard file.count == 3, let address = file[0] as? String, let sha = file[1] as? String,
                  let size = file[2] as? Int, !has(sha) else { continue }
            guard let url = URL(string: address), url.scheme == "https", Self.isHash(sha) else {
                mine.errors[sha] = "not allowed"
                continue
            }
            let task = mine.session.downloadTask(with: url) { [weak self] temp, response, error in
                // The file is gone when this block ends, so it is checked and moved here
                self?.finish(mine, sha, size, temp, response, error)
            }
            mine.tasks[sha] = task
            task.resume()
        }
        mine.session.finishTasksAndInvalidate()
    }

    private func finish(_ mine: Job, _ sha: String, _ size: Int, _ temp: URL?, _ response: URLResponse?, _ error: Error?) {
        var problem: String?
        let code = (response as? HTTPURLResponse)?.statusCode ?? 0
        if let temp = temp, error == nil, code == 200 {
            if let data = try? Data(contentsOf: temp, options: .mappedIfSafe), data.count == size,
               SHA256.hash(data: data).map({ String(format: "%02x", $0) }).joined() == sha {
                let to = store.appendingPathComponent(sha)
                do {
                    if !FileManager.default.fileExists(atPath: to.path) { try FileManager.default.moveItem(at: temp, to: to) }
                } catch {
                    problem = (error as NSError).code == NSFileWriteOutOfSpaceError ? "storage" : error.localizedDescription
                }
            } else {
                problem = "not the file it should be"
            }
        } else {
            let full = (error as NSError?)?.code == NSURLErrorCannotWriteToFile
            problem = full ? "storage" : error?.localizedDescription ?? "HTTP \(code)"
        }
        lock.lock()
        mine.tasks[sha] = nil
        mine.errors[sha] = problem
        lock.unlock()
    }

    private static func object(_ url: URL) -> [String: Any]? {
        guard let data = try? Data(contentsOf: url) else { return nil }
        return (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
    }
}
