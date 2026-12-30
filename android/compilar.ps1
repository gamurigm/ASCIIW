# Crea ASCIIW.apk con las herramientas del SDK de Android, sin Gradle.
# -Depurar permite inspeccionar la app por USB.
param([switch]$Depurar)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$sdk = $env:ANDROID_HOME ?? "$env:LOCALAPPDATA\Android\Sdk"
$bt = "$sdk\build-tools\36.0.0"
$jar = "$sdk\platforms\android-36\android.jar"
$java = $env:JAVA_HOME ?? (Get-ChildItem 'C:\Program Files\Android\openjdk\jdk-21*' | Select-Object -Last 1).FullName
$env:JAVA_HOME = $java
$tmp = Join-Path $env:TEMP "asciiw-apk-$PID"
New-Item -ItemType Directory $tmp, "$tmp\assets\fuentes" | Out-Null
try {
    foreach ($archivo in 'index.html', 'editor.css', 'editor.js', 'icono-192.png', 'icono-adaptable.png', 'MPL-2.0.txt') {
        Copy-Item "$PSScriptRoot\..\web\$archivo" "$tmp\assets"
    }
    Copy-Item "$PSScriptRoot\..\web\fuentes\*" "$tmp\assets\fuentes"
    & "$bt\aapt2.exe" compile --dir "$PSScriptRoot\res" -o "$tmp\res.zip"
    & "$bt\aapt2.exe" link -I $jar --manifest "$PSScriptRoot\AndroidManifest.xml" --java "$tmp\gen" -o "$tmp\base.apk" "$tmp\res.zip" @(if ($Depurar) { "--debug-mode" })
    & "$java\bin\javac.exe" -encoding UTF-8 --release 11 -Xlint:-options -cp $jar -d "$tmp\clases" (Get-ChildItem "$PSScriptRoot\java", "$tmp\gen" -Recurse -Filter *.java).FullName
    & "$bt\d8.bat" --lib $jar --min-api 29 --output $tmp (Get-ChildItem "$tmp\clases" -Recurse -Filter *.class).FullName
    & "$java\bin\jar.exe" uf "$tmp\base.apk" -C $tmp classes.dex -C $tmp assets # aapt2 guardaría las subcarpetas con \ y Android no las encuentra.
    & "$bt\zipalign.exe" -f 4 "$tmp\base.apk" "$tmp\listo.apk"
    # Clave de depuración: sirve para instalar por cable, no para Google Play.
    & "$bt\apksigner.bat" sign --ks "$env:USERPROFILE\.android\debug.keystore" --ks-pass pass:android --out "$PSScriptRoot\..\ASCIIW.apk" "$tmp\listo.apk"
    Remove-Item "$PSScriptRoot\..\ASCIIW.apk.idsig" -ErrorAction SilentlyContinue
    'Listo: ASCIIW.apk'
} finally { Remove-Item -Recurse -Force $tmp }
