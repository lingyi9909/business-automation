# 手工环境能力采集：默认仅发现命令，不从 PATH 启动未经批准的程序。
# 版本与帮助应由内网授权操作人员核验后，在独立安全环境执行。
$ErrorActionPreference = 'Stop'
$results = [ordered]@{ collectedAt = (Get-Date).ToString('o'); os = [System.Environment]::OSVersion.VersionString; powershell = $PSVersionTable.PSVersion.ToString(); tools = [ordered]@{} }
foreach ($tool in @('node','agent-browser','opencode')) {
    $cmd = Get-Command $tool -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    $results.tools[$tool] = @{ found = [bool]$cmd; version = 'MANUAL_APPROVED_PROBE_REQUIRED' }
}
$results.teamAI = 'MANUAL_VALIDATION_REQUIRED'
$results.privateModel = 'MANUAL_VALIDATION_REQUIRED'
$results | ConvertTo-Json -Depth 5
