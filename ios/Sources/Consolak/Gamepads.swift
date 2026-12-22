import Foundation
import GameController
import UIKit
import WebKit

/// Gamepads paired with this phone (Bluetooth or USB). Tells the host page about all of them on every change;
/// web/host/gamepads.js turns each one into a player. The buttons have the numbers of the web's "standard" gamepad.
/// Android has the same in Gamepads.java.
@MainActor
final class Gamepads: NSObject {
    private final class Pad {
        let id: Int
        let controller: GCController
        let haptics: Haptics
        var triggers = 0

        init(id: Int, controller: GCController) {
            self.id = id
            self.controller = controller
            haptics = Haptics(engine: controller.haptics?.createEngine(withLocality: .default))
        }
    }

    private weak var webView: WKWebView?
    private var pads: [Pad] = []
    private var nextId = 1
    private var active = true
    private var told = ""

    init(webView: WKWebView) {
        self.webView = webView
        super.init()
        let center = NotificationCenter.default
        for name in [Notification.Name.GCControllerDidConnect, .GCControllerDidDisconnect] {
            center.addObserver(self, selector: #selector(changed), name: name, object: nil)
        }
        // In the background nothing is heard, also not that a button is released
        center.addObserver(self, selector: #selector(resigned), name: UIApplication.willResignActiveNotification, object: nil)
        center.addObserver(self, selector: #selector(activated), name: UIApplication.didBecomeActiveNotification, object: nil)
        sync()
    }

    @objc nonisolated private func changed() { Task { @MainActor [weak self] in self?.sync() } }
    @objc nonisolated private func resigned() { Task { @MainActor [weak self] in self?.setActive(false) } }
    @objc nonisolated private func activated() { Task { @MainActor [weak self] in self?.setActive(true) } }

    private func setActive(_ on: Bool) {
        active = on
        sync()
    }

    private func sync() {
        let found = GCController.controllers().filter { $0.extendedGamepad != nil }
        for pad in pads where !found.contains(where: { $0 === pad.controller }) {
            pad.controller.extendedGamepad?.valueChangedHandler = nil
        }
        pads.removeAll { pad in !found.contains { $0 === pad.controller } }
        for controller in found where !pads.contains(where: { $0.controller === controller }) {
            pads.append(Pad(id: nextId, controller: controller))
            nextId += 1
            // Start and select belong to the game, not to iOS
            controller.extendedGamepad?.buttonMenu.preferredSystemGestureState = .disabled
            controller.extendedGamepad?.buttonOptions?.preferredSystemGestureState = .disabled
            controller.handlerQueue = .main
            controller.extendedGamepad?.valueChangedHandler = { [weak self] _, _ in
                MainActor.assumeIsolated { self?.tell() }
            }
        }
        tell()
    }

    /// again: the page was loaded and knows nothing yet
    func tell(again: Bool = false) {
        let list = pads.map(state)
        guard let data = try? JSONSerialization.data(withJSONObject: list, options: [.sortedKeys]),
              let json = String(data: data, encoding: .utf8), again || json != told else { return }
        told = json
        webView?.evaluateJavaScript("window.__gamepads=\(json);window.dispatchEvent(new Event('gamepads'))", completionHandler: nil)
    }

    private func state(_ pad: Pad) -> [String: Any] {
        let name = pad.controller.vendorName ?? "Gamepad"
        var x = 0.0, y = 0.0, u = 0.0, v = 0.0, bits = 0
        if active, let g = pad.controller.extendedGamepad {
            x = Self.step(g.leftThumbstick.xAxis.value)
            y = -Self.step(g.leftThumbstick.yAxis.value)
            u = Self.step(g.rightThumbstick.xAxis.value)
            v = -Self.step(g.rightThumbstick.yAxis.value)
            var triggers = 0
            if g.leftTrigger.value > (pad.triggers & 1 << 6 != 0 ? 0.2 : 0.4) { triggers |= 1 << 6 }
            if g.rightTrigger.value > (pad.triggers & 1 << 7 != 0 ? 0.2 : 0.4) { triggers |= 1 << 7 }
            pad.triggers = triggers
            bits = triggers
            let buttons: [(Int, GCControllerButtonInput?)] = [
                (0, g.buttonA), (1, g.buttonB), (2, g.buttonX), (3, g.buttonY),
                (4, g.leftShoulder), (5, g.rightShoulder), (8, g.buttonOptions), (9, g.buttonMenu),
                (10, g.leftThumbstickButton), (11, g.rightThumbstickButton),
                (12, g.dpad.up), (13, g.dpad.down), (14, g.dpad.left), (15, g.dpad.right),
            ]
            for (i, button) in buttons where button?.isPressed == true { bits |= 1 << i }
        }
        return ["id": pad.id, "uid": name, "name": name, "x": x, "y": y, "u": u, "v": v, "b": bits]
    }

    /// Tenths are enough for the games, and the small noise of a stick sends nothing
    private static func step(_ value: Float) -> Double { (Double(value) * 10).rounded() / 10 }

    func rumble(_ id: Int, _ pattern: [[Double]]) {
        pads.first { $0.id == id }?.haptics.play(pattern)
    }
}
