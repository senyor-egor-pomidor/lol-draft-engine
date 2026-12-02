$exe = "C:\Users\lizochka jirok\.gemini\antigravity\scratch\lol-draft-app\src-tauri\target\release\lol-draft-engine.exe"
$ico = "C:\Users\lizochka jirok\.gemini\antigravity\scratch\lol-draft-app\src-tauri\icons\icon.ico"

$ws = New-Object -ComObject WScript.Shell
$targets = @(
  [Environment]::GetFolderPath("Desktop"),
  [Environment]::GetFolderPath("Programs")
)

foreach ($dir in $targets) {
  if ($dir -and (Test-Path $dir)) {
    $lnk = Join-Path $dir "LoL Draft Engine.lnk"
    $s = $ws.CreateShortcut($lnk)
    $s.TargetPath = $exe
    $s.IconLocation = $ico
    $s.WorkingDirectory = Split-Path $exe
    $s.Save()
  }
}

Start-Process $exe
