# Lenger APK'sini derler.  Kullanim:  powershell -ExecutionPolicy Bypass -File apk_derle.ps1
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot

# Araclari bul: once ortam degiskenleri, sonra bilinen klasorler (baska bilgisayarda da calissin)
function Find-First($adaylar, $dosya) {
    foreach ($a in $adaylar) { if ($a -and (Test-Path (Join-Path $a $dosya))) { return $a } }
    return $null
}
$jdk = Find-First @($env:LENGER_JDK, "$env:USERPROFILE\Android\jdk21", $env:JAVA_HOME,
    "$env:ProgramFiles\Android\Android Studio\jbr") 'bin\java.exe'
if (-not $jdk) {
    $g = Get-ChildItem "$env:ProgramFiles\Eclipse Adoptium", "$env:ProgramFiles\Java", "$env:ProgramFiles\Microsoft" -Directory -Filter 'jdk-21*' -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($g) { $jdk = $g.FullName }
}
$sdk = Find-First @($env:LENGER_SDK, "$env:USERPROFILE\Android\Sdk", $env:ANDROID_HOME, $env:ANDROID_SDK_ROOT, "$env:LOCALAPPDATA\Android\Sdk") 'platform-tools'
if (-not $jdk) { throw "JDK 21 bulunamadi. Kur ya da LENGER_JDK ortam degiskenine klasorunu yaz (BENIOKU.md)." }
if (-not $sdk) { throw "Android SDK bulunamadi. Kur ya da LENGER_SDK ortam degiskenine klasorunu yaz (BENIOKU.md)." }
$env:JAVA_HOME = $jdk
$env:ANDROID_HOME = $sdk
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
"JDK: $jdk`nSDK: $sdk"

# Imza anahtari: guncellemenin telefona kurulabilmesi icin HEP AYNI anahtar olmali
$ks = "$env:USERPROFILE\.android\debug.keystore"
if (-not (Test-Path $ks)) {
    throw "Imza anahtari yok: $ks`nEski bilgisayardaki debug.keystore dosyasini buraya kopyala. Yeni anahtarla derlenen APK, telefondaki uygulamanin uzerine KURULMAZ."
}
if (-not (Test-Path "$root\node_modules")) { Push-Location $root; try { npm install } finally { Pop-Location } }
Set-Content "$root\android\local.properties" ("sdk.dir=" + ($env:ANDROID_HOME -replace '\\', '\\')) -Encoding ascii

Push-Location $root
try {
    npx esbuild src/main.js --bundle --minify --format=iife --target=chrome100 --outfile=www/app.js --legal-comments=none
    if ($LASTEXITCODE -ne 0) { throw "esbuild basarisiz" }
    npx cap sync android
    Push-Location android
    try { .\gradlew.bat assembleDebug --no-daemon } finally { Pop-Location }
    if ($LASTEXITCODE -ne 0) { throw "Gradle derlemesi basarisiz ($LASTEXITCODE)" }
    $apk = Get-ChildItem "$root\android\app\build\outputs\apk\debug\*.apk" | Select-Object -First 1
    New-Item -ItemType Directory -Force "$root\cikti" | Out-Null
    $out = "$root\cikti\Lenger.apk"
    Copy-Item $apk.FullName $out -Force
    "APK hazir: $out  ({0:N1} MB)" -f ((Get-Item $out).Length / 1MB)
} finally { Pop-Location }
