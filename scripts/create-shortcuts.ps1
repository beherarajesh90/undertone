<#
  Creates two Desktop shortcuts for a packaged build:
    - Undertone.lnk       launches Undertone.exe, with a Ctrl+Alt+U hotkey
    - Exit Undertone.lnk  force-closes it, with no window flash

  Run after `npm run dist`, from the project root:
    powershell -ExecutionPolicy Bypass -File scripts\create-shortcuts.ps1

  The launch hotkey is a Windows shortcut-key, not an app feature: it
  works even when Undertone isn't running, because Explorer owns it.
  Undertone also registers Ctrl+Alt+Q as its own global shortcut to quit
  while it's running (Settings > Shortcuts); the Exit shortcut here is a
  mouse-driven way to do the same thing without the app's own hotkey.
#>

$root = Split-Path -Parent $PSScriptRoot
$exe = Join-Path $root "dist\win-unpacked\Undertone.exe"
if (-not (Test-Path $exe)) {
  Write-Error "Undertone.exe not found at $exe. Run 'npm run dist' first."
  exit 1
}

$desktop = [Environment]::GetFolderPath('Desktop')
$sh = New-Object -ComObject WScript.Shell

$exitVbs = Join-Path $desktop "exit-undertone.vbs"
Set-Content -Path $exitVbs -Encoding ascii -Value 'CreateObject("WScript.Shell").Run "taskkill /IM Undertone.exe /F", 0, True'

$runLnk = $sh.CreateShortcut((Join-Path $desktop "Undertone.lnk"))
$runLnk.TargetPath = $exe
$runLnk.WorkingDirectory = Split-Path $exe
$runLnk.Description = "Start Undertone"
$runLnk.Hotkey = "CTRL+ALT+U"
$runLnk.Save()

$exitLnk = $sh.CreateShortcut((Join-Path $desktop "Exit Undertone.lnk"))
$exitLnk.TargetPath = "$env:SystemRoot\System32\wscript.exe"
$exitLnk.Arguments = "`"$exitVbs`""
$exitLnk.Description = "Stop Undertone"
$exitLnk.Save()

Write-Host "Created on the Desktop: Undertone.lnk (Ctrl+Alt+U), Exit Undertone.lnk, exit-undertone.vbs"
