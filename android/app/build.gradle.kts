plugins {
    id("com.android.application")
}

android {
    namespace = "com.mobileconsole.host"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.mobileconsole.host"
        minSdk = 26
        // 35 on purpose: avoids Android 17's new local-network restrictions in the MVP
        targetSdk = 35
        versionCode = 10
        versionName = "0.5.0"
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

// Copies the root web/ folder (game list, TV, controller, games) into the app's assets
val syncWeb = tasks.register<Sync>("syncWeb") {
    from(rootProject.file("../web"))
    into(layout.projectDirectory.dir("src/main/assets/web"))
}
tasks.matching { it.name == "preBuild" }.configureEach { dependsOn(syncWeb) }
