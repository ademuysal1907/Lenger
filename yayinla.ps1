# Lenger guncellemesini hazirlar.  Kullanim:  powershell -ExecutionPolicy Bypass -File yayinla.ps1
# 1. APK'yi derler.  2. Drive'a yuklenebilmesi icin 6,5 MB'lik parcalara boler (cikti\parcalar).
# 3. "JARVIS surum" belgesindeki "lenger" alanina konacak bilgiyi yazdirir. Parcalar herkese acik Drive klasorune yuklenir.
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
& "$root\apk_derle.ps1"
$gradle = Get-Content "$root\android\app\build.gradle" -Raw
$code = [int]([regex]::Match($gradle, 'versionCode (\d+)').Groups[1].Value)
$name = [regex]::Match($gradle, 'versionName "([^"]+)"').Groups[1].Value
$bytes = [IO.File]::ReadAllBytes("$root\cikti\Lenger.apk")
$out = "$root\cikti\parcalar"
New-Item -ItemType Directory -Force $out | Out-Null
Get-ChildItem $out -Filter 'Lenger_*' | Remove-Item -Force
$step = 6500000
$sha = [Security.Cryptography.SHA256]::Create()
$parts = @()
for ($i = 0; $i -lt $bytes.Length; $i += $step) {
    $n = [Math]::Min($step, $bytes.Length - $i)
    $chunk = New-Object byte[] $n
    [Array]::Copy($bytes, $i, $chunk, 0, $n)
    $p = Join-Path $out ("Lenger_{0}.part{1}" -f $name, ($i / $step + 1))
    [IO.File]::WriteAllBytes($p, $chunk)
    $parts += [ordered]@{ path = ($p -replace '\\', '/'); sha256 = (-join ($sha.ComputeHash($chunk) | ForEach-Object { $_.ToString('x2') })) }
}
[ordered]@{
    versionCode = $code; version = $name; size = $bytes.Length
    sha256 = (-join ($sha.ComputeHash($bytes) | ForEach-Object { $_.ToString('x2') }))
    parts = $parts
} | ConvertTo-Json -Depth 4
