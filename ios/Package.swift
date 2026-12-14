// swift-tools-version: 6.0

import PackageDescription

let package = Package(
    name: "Consolak",
    platforms: [
        .iOS(.v16),
    ],
    products: [
        // xtool: exactly one library product = the app
        .library(
            name: "Consolak",
            targets: ["Consolak"]
        ),
    ],
    targets: [
        .target(
            name: "Consolak"
        ),
    ],
    // Swift 5 mode: avoids Swift 6 strict-concurrency errors in the Network.framework callbacks
    swiftLanguageModes: [.v5]
)
