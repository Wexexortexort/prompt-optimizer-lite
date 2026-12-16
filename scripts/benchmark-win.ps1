param(
  [string]$ProcessName = "prompt-optimizer-lite.exe",
  [string]$TargetExePath = "$PSScriptRoot\..\src-tauri\target\release\prompt-optimizer-lite.exe",
  [string]$InstallerGlob = "$PSScriptRoot\..\src-tauri\target\release\bundle\nsis\*.exe",
  [string]$ConfigDir = "$env:APPDATA\com.wexexortexort.prompt-optimizer-lite",
  [string]$WebViewDir = "$env:LOCALAPPDATA\com.wexexortexort.prompt-optimizer-lite"
)

$ErrorActionPreference = "SilentlyContinue"

function Get-DirSizeMB([string]$Path) {
  if (-not (Test-Path $Path)) { return $null }
  $bytes = (Get-ChildItem -Path $Path -Recurse -File -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum
  return [math]::Round($bytes / 1MB, 2)
}

Write-Output "=== Prompt Optimizer Lite - Windows Benchmark ==="

$exeItem = Get-Item $TargetExePath
$exeMB = if ($exeItem) { [math]::Round($exeItem.Length / 1MB, 2) } else { $null }

$installerItem = Get-Item $InstallerGlob | Sort-Object LastWriteTime -Descending | Select-Object -First 1
$installerMB = if ($installerItem) { [math]::Round($installerItem.Length / 1MB, 2) } else { $null }

$configMB = Get-DirSizeMB $ConfigDir
$webviewMB = Get-DirSizeMB $WebViewDir
$totalDataMB = [math]::Round((($configMB ?? 0) + ($webviewMB ?? 0)), 2)

$procs = Get-CimInstance Win32_Process | Where-Object { $_.Name -eq $ProcessName }
$procCount = 0
$wsMB = $null
$privMB = $null

if ($procs) {
  $pids = $procs.ProcessId
  $gp = Get-Process -Id $pids
  $procCount = $gp.Count
  $wsMB = [math]::Round(($gp | Measure-Object WorkingSet64 -Sum).Sum / 1MB, 2)
  $privMB = [math]::Round(($gp | Measure-Object PrivateMemorySize64 -Sum).Sum / 1MB, 2)

  # Also check descendant WebView2 processes (direct or nested) whose CommandLine references this app's data dir or ParentProcessId is in $pids
  $wv2 = Get-CimInstance Win32_Process | Where-Object {
    $_.Name -eq "msedgewebview2.exe" -and (
      $_.ParentProcessId -in $pids -or
      ($_.CommandLine -and $_.CommandLine -match 'com\.wexexortexort\.prompt-optimizer-lite')
    )
  }
  if ($wv2) {
    $wv2Pids = $wv2.ProcessId | Select-Object -Unique
    $wv2Gp = Get-Process -Id $wv2Pids
    $procCount += $wv2Gp.Count
    $wsMB = [math]::Round($wsMB + (($wv2Gp | Measure-Object WorkingSet64 -Sum).Sum / 1MB), 2)
    $privMB = [math]::Round($privMB + (($wv2Gp | Measure-Object PrivateMemorySize64 -Sum).Sum / 1MB), 2)
  }
}

Write-Output ""
Write-Output "| 指标 | 原版 PromptOptimizer 2.19.0 | Prompt Optimizer Lite |"
Write-Output "| --- | ---: | ---: |"
Write-Output ("| 单可执行文件 / 安装目录 | 453.57 MB | {0} |" -f $(if ($null -ne $exeMB) { "$exeMB MB (单文件)" } else { "未构建" }))
Write-Output ("| NSIS 安装包体积 | 128.00 MB | {0} |" -f $(if ($null -ne $installerMB) { "$installerMB MB" } else { "未构建" }))
Write-Output ("| 进程数 (含 WebView2 子进程) | 4 | {0} |" -f $(if ($procCount -gt 0) { "$procCount" } else { "未运行" }))
Write-Output ("| 工作集内存 (Working Set) | 614.10 MB | {0} |" -f $(if ($null -ne $wsMB) { "$wsMB MB" } else { "未运行" }))
Write-Output ("| 私有内存 (Private) | 416.20 MB | {0} |" -f $(if ($null -ne $privMB) { "$privMB MB" } else { "未运行" }))
Write-Output ("| 配置与缓存目录 | 136.74 MB | {0} |" -f "$totalDataMB MB")
