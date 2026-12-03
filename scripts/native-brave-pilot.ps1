param(
    [ValidateSet('Check', 'Enroll', 'Start')]
    [string]$Mode = 'Check'
)

$ErrorActionPreference = 'Stop'
if ([Environment]::OSVersion.Platform -ne [PlatformID]::Win32NT) {
    throw 'Die lokale Brave-Ablage benoetigt Windows.'
}

$udiRoot = Split-Path $PSScriptRoot -Parent
$secretDirectory = Join-Path $udiRoot '.udi/brave-pilot'
$keyFile = Join-Path $secretDirectory 'key.dpapi'
$budgetFile = Join-Path $secretDirectory 'budget.sqlite'

if ($Mode -eq 'Enroll') {
    Write-Host 'Nur einen freigegebenen Brave-Search-Prepaid-Schluessel mit USD 0 Einzahlung, Usage Limit und ohne Auto-Reload verwenden.'
    $key = Read-Host 'Freigegebenen Brave-Suchschluessel verdeckt eingeben' -AsSecureString
    if ($key.Length -eq 0) { throw 'Es wurde kein Schluessel gespeichert.' }
    try {
        New-Item -ItemType Directory -Path $secretDirectory -Force | Out-Null
        ConvertFrom-SecureString -SecureString $key | Set-Content -LiteralPath $keyFile -NoNewline -Encoding Ascii
    } finally {
        $key.Dispose()
    }
}

if (!(Test-Path -LiteralPath $keyFile -PathType Leaf)) {
    Write-Host 'Brave-Pilot aus. Im lokalen Windows-Speicher liegt kein freigegebener Schluessel.'
    exit 1
}

try {
    $key = ConvertTo-SecureString (Get-Content -LiteralPath $keyFile -Raw)
} catch {
    throw 'Der lokale Brave-Schluessel konnte unter diesem Windows-Konto nicht entschluesselt werden.'
}
$start = New-Object System.Diagnostics.ProcessStartInfo
$start.FileName = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
$start.WorkingDirectory = $udiRoot
$start.Arguments = 'scripts/native-usb-catalog-service.mjs'
if ($Mode -ne 'Start') { $start.Arguments += ' --brave-check' }
$start.UseShellExecute = $false
$start.EnvironmentVariables['UDI_BRAVE_PILOT_APPROVED'] = '1'
$start.EnvironmentVariables['UDI_BRAVE_BUDGET_DB'] = $budgetFile
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($key)
try {
    $start.EnvironmentVariables['UDI_BRAVE_API_KEY'] = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
    $process = [Diagnostics.Process]::Start($start)
} finally {
    $start.EnvironmentVariables.Remove('UDI_BRAVE_API_KEY')
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
    $key.Dispose()
}
$process.WaitForExit()
$code = $process.ExitCode
$process.Dispose()
exit $code
