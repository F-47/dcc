# Installs the newest DevEye: irm https://deveye.vercel.app/install.ps1 | iex
& {
  $ErrorActionPreference = 'Stop'
  $ProgressPreference = 'SilentlyContinue'
  $release = 'https://github.com/F-47/deveye/releases/latest/download/latest.json'
  $folder = Join-Path ([IO.Path]::GetTempPath()) "deveye-$([guid]::NewGuid())"
  New-Item -ItemType Directory $folder | Out-Null

  try {
    $manifest = Join-Path $folder 'latest.json'
    Invoke-WebRequest $release -OutFile $manifest -UseBasicParsing
    $latest = Get-Content $manifest -Raw | ConvertFrom-Json

    Write-Host "Downloading DevEye $($latest.version)..."
    $setup = Join-Path $folder 'deveye-setup.exe'
    Invoke-WebRequest $latest.platforms.'windows-x86_64'.url -OutFile $setup -UseBasicParsing

    Write-Host 'Installing...'
    # -Wait would also wait for DevEye, which the installer opens at the end.
    $install = Start-Process $setup '/P /R' -PassThru
    $null = $install.Handle
    $install.WaitForExit()
    if ($install.ExitCode -ne 0) { throw "The installer stopped with code $($install.ExitCode)." }
    Write-Host 'DevEye is installed. You find it in the Start menu.'
  }
  finally {
    Remove-Item $folder -Recurse -Force -ErrorAction SilentlyContinue
  }
}
