import SwiftUI
import UIKit

@main
struct ConsolakApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var appDelegate
    @Environment(\.scenePhase) private var scenePhase

    var body: some Scene {
        WindowGroup {
            ContentView()
                .ignoresSafeArea()
                .statusBarHidden(true)
                .persistentSystemOverlays(.hidden)
                // The pad has buttons on the top and right edges: the first swipe there belongs to the game
                .defersSystemGestures(on: .all)
                .preferredColorScheme(.dark)
        }
        .onChange(of: scenePhase) { phase in
            // iOS stops the server in the background; look after it when we come back
            if phase == .active { ConsoleServer.shared.checkAfterBackground() }
        }
    }
}

final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
    ) -> Bool {
        // Keep the screen from locking during play (a locked screen suspends the app and the server)
        application.isIdleTimerDisabled = true
        ConsoleServer.shared.start()
        return true
    }

    // A display connected with a cable gets its own window (ExternalDisplay.swift); SwiftUI keeps the phone's window
    func application(
        _ application: UIApplication,
        configurationForConnecting connectingSceneSession: UISceneSession,
        options: UIScene.ConnectionOptions
    ) -> UISceneConfiguration {
        if connectingSceneSession.role == .windowExternalDisplayNonInteractive { return ExternalDisplay.configuration() }
        return UISceneConfiguration(name: nil, sessionRole: connectingSceneSession.role)
    }
}

struct ContentView: View {
    @ObservedObject var server = ConsoleServer.shared

    var body: some View {
        ZStack {
            Color.black
            ExternalDisplayRegistration()
            if server.isReady {
                HostWebView(url: URL(string: "http://127.0.0.1:\(ConsoleServer.httpPort)/host")!)
            } else if let error = server.error {
                VStack(spacing: 12) {
                    Text("Server failed to start").font(.headline)
                    Text(error).font(.footnote).multilineTextAlignment(.center)
                    Button("Retry") { server.restartIfNeeded(force: true) }
                }
                .foregroundColor(.white)
                .padding()
            } else {
                ProgressView().tint(.white)
            }
        }
    }
}
