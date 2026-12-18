plugins {
    id("com.android.application")
}

// One version for both apps: package.json at the project root (see scripts/version.mjs)
val appVersion: String = Regex("\"version\"\\s*:\\s*\"([^\"]+)\"")
    .find(rootProject.file("../package.json").readText())!!.groupValues[1]
val appBuild: Int = appVersion.split(".").map { it.toInt() }.let { it[0] * 10000 + it[1] * 100 + it[2] }

android {
    namespace = "com.mobileconsole.host"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.mobileconsole.host"
        minSdk = 26
        // 35 on purpose: avoids Android 17's new local-network restrictions in the MVP
        targetSdk = 35
        versionCode = appBuild
        versionName = appVersion
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

// Puts web/ (host, TV, guest page), games/ and controllers/ together in the app's assets.
// iOS does the same in scripts/sync-ios.mjs.
val syncWeb = tasks.register<Sync>("syncWeb") {
    from(rootProject.file("../web"))
    from(rootProject.file("../games")) {
        into("games")
        exclude("duel/assets/models/**", "duel/assets/audio/**")
    }
    from(rootProject.file("../controllers")) { into("controllers") }
    into(layout.projectDirectory.dir("src/main/assets/web"))
}
tasks.matching { it.name == "preBuild" }.configureEach { dependsOn(syncWeb) }
