import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("rust")
}

val tauriProperties =
        Properties().apply {
            val propFile = file("tauri.properties")
            if (propFile.exists()) {
                propFile.inputStream().use { load(it) }
            }
        }

val signingProperties =
        Properties().apply {
            val envFile = rootProject.file("../../../.env")
            if (envFile.exists()) {
                envFile.inputStream().use { load(it) }
            }
        }
val hasReleaseSigning =
        listOf("ANDROID_KEYSTORE_FILE", "ANDROID_KEYSTORE_PASSWORD", "ANDROID_KEY_ALIAS")
                .all { !signingProperties.getProperty(it).isNullOrBlank() }



android {
    compileSdk = 36
    namespace = "com.pokeatlas.pokeatlas"
    defaultConfig {
        manifestPlaceholders["usesCleartextTraffic"] = "false"
        applicationId = "com.pokeatlas.pokeatlas"
        minSdk = 24
        targetSdk = 36
        versionCode = tauriProperties.getProperty("tauri.android.versionCode", "1").toInt()
        versionName = tauriProperties.getProperty("tauri.android.versionName", "1.0")
    }
    signingConfigs {
        if (hasReleaseSigning) {
            create("release") {
                storeFile = File(signingProperties.getProperty("ANDROID_KEYSTORE_FILE")!!)
                storePassword = signingProperties.getProperty("ANDROID_KEYSTORE_PASSWORD")
                keyAlias = signingProperties.getProperty("ANDROID_KEY_ALIAS")
                keyPassword = signingProperties.getProperty("ANDROID_KEYSTORE_PASSWORD")
            }
        }
    }
    buildTypes {
        getByName("debug") {
            manifestPlaceholders["usesCleartextTraffic"] = "true"
            isDebuggable = true
            isJniDebuggable = true
            isMinifyEnabled = false
            packaging {
                jniLibs.keepDebugSymbols.add("*/arm64-v8a/*.so")
                jniLibs.keepDebugSymbols.add("*/armeabi-v7a/*.so")
                jniLibs.keepDebugSymbols.add("*/x86/*.so")
                jniLibs.keepDebugSymbols.add("*/x86_64/*.so")
            }
        }
        getByName("release") {
            if (hasReleaseSigning) {
                signingConfig = signingConfigs.getByName("release")
            }
            isMinifyEnabled = true
            proguardFiles(
                    *fileTree(".") { include("**/*.pro") }
                            .plus(getDefaultProguardFile("proguard-android-optimize.txt"))
                            .toList()
                            .toTypedArray()
            )
        }
    }
    kotlinOptions { jvmTarget = "1.8" }
    buildFeatures { buildConfig = true }
}

tasks.configureEach {
    if (name.startsWith("assembleRelease") || name.startsWith("bundleRelease")) {
        doFirst {
            check(hasReleaseSigning) {
                "Android release signing requires ANDROID_KEYSTORE_FILE, ANDROID_KEYSTORE_PASSWORD, and ANDROID_KEY_ALIAS in the project-root .env file."
            }
        }
    }
}

rust { rootDirRel = "../../../" }

dependencies {
    implementation("androidx.webkit:webkit:1.14.0")
    implementation("androidx.appcompat:appcompat:1.7.1")
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("com.google.android.material:material:1.12.0")
    testImplementation("junit:junit:4.13.2")
    androidTestImplementation("androidx.test.ext:junit:1.1.4")
    androidTestImplementation("androidx.test.espresso:espresso-core:3.5.0")
}

apply(from = "tauri.build.gradle.kts")
