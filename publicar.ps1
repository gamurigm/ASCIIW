# Publica en GitHub la versión que indica android/AndroidManifest.xml, a partir del último commit de main.
# pwsh -File publicar.ps1 -Titulo 'Videos largos' -Notas notas.md
# Con -Ensayo crea y comprueba los archivos, pero no publica nada.
param([string]$Titulo, [string]$Notas, [switch]$Ensayo)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
Set-Location $PSScriptRoot
# Si la clave de firma cambia, los celulares con ASCIIW instalado rechazan la actualización.
$clave = 'f36f52b810c304808728b18719d31d5048352bf1ede361ba2a0bd851981afeb3'
$version = ([xml](git show HEAD:android/AndroidManifest.xml)).manifest.versionName
$etiqueta = "v$version.0"
$commit = git rev-parse HEAD

if (-not $Ensayo) {
    if (-not $Titulo -or -not (Test-Path $Notas)) { throw 'Indica -Titulo y -Notas con un archivo que exista.' }
    if (git ls-remote origin "refs/tags/$etiqueta") { throw "$etiqueta ya existe. Sube versionCode y versionName en el manifiesto." }
    if (-not (git ls-remote origin refs/heads/main).StartsWith($commit)) { throw 'El último commit no está en main de GitHub.' }
    if ((gh run list --workflow pruebas.yml --branch main --commit $commit --json conclusion --jq '.[0].conclusion') -ne 'success') {
        throw 'Las pruebas de GitHub no han terminado bien en este commit.'
    }
}

$tmp = Join-Path $env:TEMP "asciiw-publicar-$PID"
New-Item -ItemType Directory $tmp | Out-Null
try {
    # Sale del commit, no de la carpeta: así no se cuela nada sin guardar en git.
    git -c core.autocrlf=input archive -o "$tmp\codigo.zip" HEAD android web src-tauri
    Expand-Archive "$tmp\codigo.zip" $tmp
    & "$tmp\android\compilar.ps1"
    git -c core.autocrlf=input archive -o "$tmp\ASCIIW-web.zip" HEAD:web

    # Aprovecha lo que ya esté compilado de otras veces. web/editor.js ya viene en el commit.
    $env:CARGO_TARGET_DIR ??= "$PSScriptRoot\src-tauri\target"
    '{"build":{"beforeBuildCommand":""}}' | Set-Content "$tmp\tauri.json"
    Push-Location $tmp
    try { & "$PSScriptRoot\node_modules\.bin\tauri.cmd" build --config "$tmp\tauri.json" '--' --locked } finally { Pop-Location }
    Copy-Item "$env:CARGO_TARGET_DIR\release\bundle\nsis\ASCIIW_$version.0_x64-setup.exe" "$tmp\ASCIIW-setup.exe"

    $sdk = $env:ANDROID_HOME ?? "$env:LOCALAPPDATA\Android\Sdk"
    $certificado = & "$sdk\build-tools\36.0.0\apksigner.bat" verify --print-certs "$tmp\ASCIIW.apk"
    if (-not ($certificado -match $clave)) { throw 'El APK no lleva la clave de firma de siempre.' }

    # Con saltos de línea de Windows, sha256sum -c no encuentra los archivos.
    $sumas = 'ASCIIW.apk', 'ASCIIW-setup.exe', 'ASCIIW-web.zip' | ForEach-Object { "$((Get-FileHash "$tmp\$_").Hash.ToLower())  $_`n" }
    $sumas | Set-Content "$tmp\SHA256SUMS.txt" -NoNewline
    $sumas
    if ($Ensayo) { "Ensayo de ASCIIW $version terminado. No se publicó nada."; return }
    gh release create $etiqueta "$tmp\ASCIIW.apk" "$tmp\ASCIIW-setup.exe" "$tmp\ASCIIW-web.zip" "$tmp\SHA256SUMS.txt" --target $commit --title "ASCIIW $version · $Titulo" --notes-file $Notas
} finally { Remove-Item -Recurse -Force $tmp }
