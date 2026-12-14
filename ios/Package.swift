// swift-tools-version: 6.0

import PackageDescription

let package = Package(
    name: "MobileConsole",
    platforms: [
        .iOS(.v16),
    ],
    products: [
        // xtool: exactly one library product = the app
        .library(
            name: "MobileConsole",
            targets: ["MobileConsole"]
        ),
    ],
    targets: [
        .target(
            name: "MobileConsole"
        ),
    ],
    // Swift 5 mode: avoids Swift 6 strict-concurrency errors in the Network.framework callbacks
    swiftLanguageModes: [.v5]
)
