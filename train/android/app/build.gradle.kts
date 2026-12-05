// 전국 철도 경영 안드로이드 앱: train/web 의 게임 파일을 그대로 앱 안에 넣어 WebView로 실행
import java.util.Properties

plugins { id("com.android.application") }

// 서명 키(저장소에 넣지 않음): train/android/keystore.properties 가 있으면 그걸로 release 서명
val ksProps = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}

android {
    namespace = "kr.railgame.app"
    compileSdk = 35
    defaultConfig {
        applicationId = "kr.railgame.app"
        minSdk = 24
        targetSdk = 35
        versionCode = 102
        versionName = "1.02"
    }
    signingConfigs {
        if (ksProps.isNotEmpty()) create("release") {
            storeFile = rootProject.file(ksProps.getProperty("storeFile"))
            storePassword = ksProps.getProperty("storePassword")
            keyAlias = ksProps.getProperty("keyAlias")
            keyPassword = ksProps.getProperty("keyPassword")
        }
    }
    // 두 가지 앱: normal(일반) · dev(개발자용: dev.html로 시작, 속도 30·100배 등. 따로 설치되도록 id 뒤에 .dev)
    buildFeatures { buildConfig = true; resValues = true }
    flavorDimensions += "mode"
    productFlavors {
        create("normal") {
            dimension = "mode"
            resValue("string", "app_name", "전국 철도 경영")
            buildConfigField("String", "START_PAGE", "\"index.html\"")
        }
        create("dev") {
            dimension = "mode"
            applicationIdSuffix = ".dev"
            versionNameSuffix = "-dev"
            resValue("string", "app_name", "전국 철도 경영 (개발자용)")
            buildConfigField("String", "START_PAGE", "\"dev.html\"")
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = false
            if (ksProps.isNotEmpty()) signingConfig = signingConfigs.getByName("release")
        }
    }
    // 게임 파일(train/web)을 앱 assets/www 로
    sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("webassets"))
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
}

val copyWeb by tasks.registering(Copy::class) {
    from(rootProject.file("../web")) { include("*.html", "*.js", "*.png", "*.json") } // dev.html도 넣음(개발자용 앱이 씀)
    into(layout.buildDirectory.dir("webassets/www"))
}
tasks.named("preBuild") { dependsOn(copyWeb) }

dependencies {
    implementation("androidx.webkit:webkit:1.12.1")
}
