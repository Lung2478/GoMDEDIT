<#
.SYNOPSIS
    GoMDEDIT safe batch rebuild example (PowerShell).
    Runs info -> audit -> batch (to a separate output folder) -> check without modifying source files.
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$ExePath,

    [Parameter(Mandatory = $true)]
    [string]$SourceDir,

    [Parameter(Mandatory = $true)]
    [string]$OutputDir,

    [ValidateSet("lf", "crlf")]
    [string]$Eol = "lf",

    [string]$Extensions = ""
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path -LiteralPath $ExePath -PathType Leaf)) {
    throw "GoMDEDIT.exe not found: $ExePath"
}

$ReportDir = Join-Path $env:TEMP ("gomdedit_reports_" + (Get-Date -Format "yyyyMMdd_HHmmss"))
New-Item -ItemType Directory -Path $ReportDir -Force | Out-Null

function Invoke-GoMDEDIT {
    param([string[]]$CliArgs)
    $proc = Start-Process -FilePath $ExePath -ArgumentList $CliArgs -Wait -PassThru -NoNewWindow
    return $proc.ExitCode
}

Write-Host "[1/4] Checking GoMDEDIT info..."
$infoReport = Join-Path $ReportDir "info.json"
$code = Invoke-GoMDEDIT @("info", "--json", "--report", $infoReport)
if ($code -ne 0) { throw "info failed with exit code $code" }
Get-Content -Encoding UTF8 $infoReport

Write-Host "`n[2/4] Running read-only audit on $SourceDir ..."
$auditReport = Join-Path $ReportDir "audit.json"
$auditArgs = @("audit", $SourceDir, "--json", "--report", $auditReport)
if ($Extensions) { $auditArgs += @("--extensions", $Extensions) }
$code = Invoke-GoMDEDIT $auditArgs
if ($code -ne 0) { throw "audit failed with exit code $code" }
$auditJson = Get-Content -Encoding UTF8 $auditReport -Raw | ConvertFrom-Json
Write-Host ("  Scanned: {0}, Needs attention: {1}, Mojibake: {2}" -f `
    $auditJson.summary.total, $auditJson.summary.needsAttention, $auditJson.summary.mojibakeDetected)

Write-Host "`n[3/4] Running safe batch rebuild to separate folder $OutputDir ..."
$batchReport = Join-Path $ReportDir "batch.json"
$batchArgs = @("batch", $SourceDir, "--output", $OutputDir, "--eol", $Eol, "--json", "--report", $batchReport)
if ($Extensions) { $batchArgs += @("--extensions", $Extensions) }
$code = Invoke-GoMDEDIT $batchArgs
if ($code -ne 0) {
    Get-Content -Encoding UTF8 $batchReport
    throw "batch failed with exit code $code"
}
$batchJson = Get-Content -Encoding UTF8 $batchReport -Raw | ConvertFrom-Json
Write-Host ("  Written: {0}, Mojibake restored: {1}, EOL normalized: {2}" -f `
    $batchJson.summary.written, $batchJson.summary.mojibakeRestored, $batchJson.summary.eolNormalized)

Write-Host "`n[4/4] Validating rebuilt output folder $OutputDir ..."
$checkReport = Join-Path $ReportDir "check.json"
$checkArgs = @("check", $OutputDir, "--json", "--report", $checkReport)
if ($Extensions) { $checkArgs += @("--extensions", $Extensions) }
$code = Invoke-GoMDEDIT $checkArgs
$checkJson = Get-Content -Encoding UTF8 $checkReport -Raw | ConvertFrom-Json
Write-Host ("  Check exit code: {0}, Total issues: {1}" -f $code, $checkJson.summary.totalIssues)
Write-Host "Reports saved in: $ReportDir"
exit $code
