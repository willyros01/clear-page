param([Parameter(Mandatory)][string]$Installer)
$ErrorActionPreference = 'Stop'
$destination = Join-Path $env:RUNNER_TEMP 'ATE installed shortcut test'
$links = @(
  (Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) 'ATE.lnk'),
  (Join-Path ([Environment]::GetFolderPath('Programs')) 'ATE.lnk')
)
$shell = New-Object -ComObject WScript.Shell

function Install-ATE([string[]]$Flags) {
  # NSIS expects /D last and takes the full remaining command line as the path.
  $p = Start-Process -FilePath $Installer -ArgumentList ($Flags + "/D=$destination") -Wait -PassThru
  if ($p.ExitCode -ne 0) { throw "ATE installation failed: $($p.ExitCode)" }
}

function Test-Shortcuts([string]$Phase) {
  foreach ($file in $links) {
    if (!(Test-Path -LiteralPath $file -PathType Leaf)) { throw "$Phase shortcut missing: $file" }
    $link = $shell.CreateShortcut($file)
    if (!$link.TargetPath -or $link.TargetPath -ne $exe -or !(Test-Path -LiteralPath $link.TargetPath -PathType Leaf)) {
      throw "$Phase shortcut has an invalid target '$($link.TargetPath)': $file"
    }
    try {
      Start-Process -FilePath $file
      $deadline = [DateTime]::UtcNow.AddSeconds(40)
      do {
        Start-Sleep -Milliseconds 500
        $app = Get-Process -Name ([IO.Path]::GetFileNameWithoutExtension($exe)) -ErrorAction SilentlyContinue |
          Where-Object { $_.Path -eq $exe -and $_.MainWindowHandle -ne [IntPtr]::Zero } | Select-Object -First 1
      } while (!$app -and [DateTime]::UtcNow -lt $deadline)
      if (!$app) { throw "$Phase shortcut did not open the installed ATE window: $file" }
      "PASS: $Phase shortcut opened ATE: $file"
    } finally {
      Get-Process -Name ([IO.Path]::GetFileNameWithoutExtension($exe)) -ErrorAction SilentlyContinue |
        Where-Object Path -eq $exe | Stop-Process -ErrorAction SilentlyContinue
    }
  }
}

Install-ATE -Flags @('/S')
$exe = @('ate-desktop.exe','ATE.exe') | ForEach-Object { Join-Path $destination $_ } |
  Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1
if (!$exe) { throw "Installer did not put ATE in $destination" }
Test-Shortcuts 'Clean install'

# Update mode is where Tauri skips creation if it cannot recognize an old link.
foreach ($file in $links) {
  Remove-Item -LiteralPath $file -Force
  $stale = $shell.CreateShortcut($file)
  $stale.TargetPath = Join-Path $destination 'missing-old-ATE.exe'
  $stale.Save()
}
# The desktop fixture deliberately has a blank Target, rather than simply
# pointing to a missing file. An MS-SHLLINK header followed by the terminal
# block, with optional-data flags clear, represents this case.
$blankLink = [byte[]]::new(80)
[BitConverter]::GetBytes([uint32]76).CopyTo($blankLink, 0)
([Guid]'00021401-0000-0000-C000-000000000046').ToByteArray().CopyTo($blankLink, 4)
[BitConverter]::GetBytes([uint32]1).CopyTo($blankLink, 60)
[IO.File]::WriteAllBytes($links[0], $blankLink)
if ($shell.CreateShortcut($links[0]).TargetPath) { throw 'Expected the Desktop fixture to have a blank Target' }
Install-ATE -Flags @('/S','/UPDATE')
Test-Shortcuts 'Upgrade with blank Desktop and stale Start menu links'
