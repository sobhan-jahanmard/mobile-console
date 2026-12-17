import CoreHaptics
import Foundation

/// Plays the vibration patterns that web/ sends: [[start ms, length ms, strength 0-1, sharpness 0-1], ...].
/// Android has the same in Haptics.java. The patterns themselves live in controllers/.
/// Use it on the main thread.
final class Haptics {
    /// Parts up to this length are single taps.
    private static let tapMs = 30.0

    private var engine: CHHapticEngine?
    private var running = false

    /// This phone's own motor
    convenience init() {
        let here = CHHapticEngine.capabilitiesForHardware().supportsHaptics
        self.init(engine: here ? try? CHHapticEngine() : nil)
    }

    /// Another motor: a gamepad (Gamepads.swift)
    init(engine: CHHapticEngine?) {
        guard let engine = engine else { return }
        engine.playsHapticsOnly = true
        // iOS stops the engine in the background and on audio interruptions: start it again on the next pattern
        engine.stoppedHandler = { [weak self] _ in
            DispatchQueue.main.async { self?.running = false }
        }
        engine.resetHandler = { [weak self] in
            DispatchQueue.main.async { self?.running = false }
        }
        self.engine = engine
        start()
    }

    func play(_ parts: [[Double]]) {
        guard let engine = engine, !parts.isEmpty, parts.allSatisfy({ $0.count == 4 }) else { return }
        if !running { start() }
        guard running else { return }
        do {
            let pattern = try CHHapticPattern(events: parts.map(Haptics.event), parameters: [])
            try engine.makePlayer(with: pattern).start(atTime: CHHapticTimeImmediate)
        } catch {
            running = false
        }
    }

    private func start() {
        do {
            try engine?.start()
            running = engine != nil
        } catch {
            running = false
        }
    }

    private static func event(_ part: [Double]) -> CHHapticEvent {
        let parameters = [
            CHHapticEventParameter(parameterID: .hapticIntensity, value: Float(part[2])),
            CHHapticEventParameter(parameterID: .hapticSharpness, value: Float(part[3])),
        ]
        let start = part[0] / 1000
        if part[1] <= tapMs {
            return CHHapticEvent(eventType: .hapticTransient, parameters: parameters, relativeTime: start)
        }
        return CHHapticEvent(eventType: .hapticContinuous, parameters: parameters, relativeTime: start, duration: part[1] / 1000)
    }
}
