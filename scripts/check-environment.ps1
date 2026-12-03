# 只读版本及命令能力采集；不登录业务系统、不执行安装、不调用模型。
$ErrorActionPreference = 'Stop'
$results = [ordered]@{ collectedAt = (Get-Date).ToString('o'); os = [System.Environment]::OSVersion.VersionString; powershell = $PSVersionTable.PSVersion.ToString(); tools = [ordered]@{} }
foreach ($tool in @('node','agent-browser','opencode')) {
    $cmd = Get-Command $tool -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $cmd) { $results.tools[$tool] = @{ found = $false }; continue }
    try {
        $version = & $cmd.Source --version 2>&1 | Out-String
        $exit = $LASTEXITCODE
        $results.tools[$tool] = @{ found = $true; version = $version.Trim(); exitCode = $exit }
    } catch { $results.tools[$tool] = @{ found = $true; error = 'VERSION_PROBE_FAILED' } }
}
$results.teamAI = 'MANUAL_VALIDATION_REQUIRED'
$results.privateModel = 'MANUAL_VALIDATION_REQUIRED'
$results | ConvertTo-Json -Depth 5
