import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.ksp)
}

val localProps = Properties().apply {
    val file = rootProject.file("local.properties")
    if (file.exists()) file.inputStream().use(::load)
}

fun secretOrEmpty(key: String): String =
    (localProps.getProperty(key) ?: System.getenv(key) ?: "").replace("\"", "")

android {
    namespace = "tr.com.ulcbilisim.ulcplayer"
    compileSdk = 36

    defaultConfig {
        applicationId = "tr.com.ulcbilisim.ulcplayer"
        minSdk = 23
        targetSdk = 36
        versionCode = 1
        versionName = "1.0.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        buildConfigField("String", "YOUTUBE_API_KEY", "\"${secretOrEmpty("YOUTUBE_API_KEY")}\"")
        buildConfigField(
            "String",
            "ULC_PORTAL_BASE_URL",
            "\"${secretOrEmpty("ULC_PORTAL_BASE_URL").ifBlank { "https://ulcbilisim.com.tr/ulcplayer/" }}\""
        )
        buildConfigField(
            "String",
            "ULC_ADS_CONFIG_URL",
            "\"${secretOrEmpty("ULC_ADS_CONFIG_URL").ifBlank { "https://ulcbilisim.com.tr/ads/" }}\""
        )
    }

    flavorDimensions += "tier"
    productFlavors {
        create("free") {
            dimension = "tier"
            applicationIdSuffix = ".free"
            buildConfigField("boolean", "ADS_ENABLED", "true")
            buildConfigField("String", "FLAVOR_NAME", "\"free\"")
            manifestPlaceholders["ADMOB_APP_ID"] =
                secretOrEmpty("ADMOB_APP_ID").ifBlank { "ca-app-pub-3940256099942544~3347511713" }
        }
        create("pro") {
            dimension = "tier"
            applicationIdSuffix = ".pro"
            buildConfigField("boolean", "ADS_ENABLED", "false")
            buildConfigField("String", "FLAVOR_NAME", "\"pro\"")
        }
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(platform(libs.compose.bom))
    implementation(libs.compose.material3)
    implementation(libs.compose.ui)
    implementation(libs.compose.ui.graphics)
    implementation(libs.compose.icons)
    implementation(libs.kotlinx.coroutines.android)
    implementation(libs.media3.exoplayer)
    implementation(libs.media3.session)
    implementation(libs.room.runtime)
    implementation(libs.room.ktx)
    ksp(libs.room.compiler)
    implementation(libs.datastore.prefs)
    implementation(libs.work.runtime)
    implementation(libs.okhttp)

    // AdMob ve UMP yalnızca free sürümüne dahil edilir; pro sürümünde hiç yoktur.
    "freeImplementation"(libs.admob.sdk)
    "freeImplementation"(libs.ump.sdk)

    testImplementation(libs.junit)
}
