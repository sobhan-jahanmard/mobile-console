pluginManagement {
    repositories {
        // Mirror of Google Maven (dl.google.com is blocked from Iran)
        maven("https://maven.myket.ir")
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        maven("https://maven.myket.ir")
        google()
        mavenCentral()
    }
}
rootProject.name = "MobileConsoleHost"
include(":app")
