plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.eldablos.hexwake"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.eldablos.hexwake"
        minSdk = 26
        targetSdk = 35
        versionCode = 20
        versionName = "0.20"
    }

    signingConfigs {
        // Same fixed debug key as the other app, so new builds install over old ones.
        getByName("debug") {
            storeFile = rootProject.file("app/debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.webkit:webkit:1.12.1")
}
