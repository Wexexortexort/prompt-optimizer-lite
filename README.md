<div align="center">

# PromptOptimizerLite

**简体中文** | [English](README.en.md)

一个从零构建的轻量级 Windows 桌面提示词优化伴侣<br/>
基于 **Tauri v2 (Rust + WebView2)** + **React 19 + TypeScript + Tailwind CSS v4**

[![Release](https://img.shields.io/github/v/release/Wexexortexort/prompt-optimizer-lite?style=flat-square&color=0071E3)](https://github.com/Wexexortexort/prompt-optimizer-lite/releases/latest)
[![Platform](https://img.shields.io/badge/Platform-Windows%2010%2F11%20x64-0078D6?style=flat-square)](#下载安装)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-24C8D8?style=flat-square)](https://v2.tauri.app/)
[![License](https://img.shields.io/github/license/Wexexortexort/prompt-optimizer-lite?style=flat-square)](LICENSE)

<br/>

<img src="docs/screenshots/workspace-light.png" alt="PromptOptimizerLite 浅色毛玻璃工作台" width="820" />

</div>

## 实战示例：用它来优化开发它自己的提示词

在开发 PromptOptimizerLite 期间，用默认模板 **「深度意图猜测」** 将一句随手打出的口语需求，整理成边界清晰、可直接交给 AI 编码助手执行的提示词：

> **原始输入（口语需求）**  
> 帮我做个 Windows 桌面端提示词优化工具，别用 Electron 太重了，窗口小一点有毛玻璃质感，能随时按快捷键呼出，但别用 Alt+Space 太容易冲突，开机自启最好静默缩到托盘里

> **优化结果（深度意图猜测）**
> - **核心目标**：构建超轻量级 Windows 桌面提示词优化浮窗，随呼随用、低资源常驻。
> - **轻量技术栈**：避免 Electron，改用 Tauri + 系统 WebView2 控制体积与内存。
> - **紧凑毛玻璃**：无边框小窗搭配通透质感，贴边常驻不挡视线。
> - **防冲突热键**：支持自定义全局呼出，禁用 `Alt+Space`，可随时关闭。
> - **静默自启**：开机默认 `--minimized` 缩入托盘，不弹主窗。

## 下载安装

前往 [GitHub Releases 最新版本](https://github.com/Wexexortexort/prompt-optimizer-lite/releases/latest) 直接下载：

- **`PromptOptimizerLite_<version>_x64-setup.exe`**（推荐）：标准 Windows x64 安装包（当前用户目录安装，支持中英文界面）。
- **`PromptOptimizerLite_<version>_x64-portable.exe`**：单文件免安装便携版，双击即用（需系统自带 WebView2 Runtime，Windows 10/11 通常已内置）。
- **`SHA256SUMS.txt`**：安装包与便携版文件的 SHA-256 校验值。

## 使用前提与模型 API 接入

> **本软件不内置模型额度，也不经过任何第三方中转服务器。** 使用前需要自行准备一个模型 API Key，或连接本机运行的本地模型服务（无需 Key）。

- **支持的协议与 12 套内置预设**：
  - **OpenAI 兼容协议**：OpenAI、DeepSeek、Grok、智谱 GLM、SiliconFlow、OpenRouter、MiniMax，以及任意自定义 OpenAI 兼容端点；
  - **原生协议**：Anthropic Claude、Google Gemini；
  - **本地部署（免 Key）**：Ollama（`http://localhost:11434/v1`）、LM Studio（`http://localhost:1234/v1`）。
- **快速接入步骤**：
  1. 首次启动会弹出快速引导（可跳过）；
  2. 后续可随时点击顶栏模型下拉框底部的「添加更多模型…」或右上角「设置 → 模型管理」；
  3. 选择预设、填入 API Key（本地模型可留空），支持一键「拉取」远端模型列表并「测试」连通性。
- **隐私与网络**：API Key 仅保存在本机 `%APPDATA%\com.wexexortexort.prompt-optimizer-lite\config.json`；所有请求由 Rust 后端直连你配置的目标 API，自动继承 Windows 系统代理。

## 更多界面预览

<p align="center">
  <img src="docs/screenshots/workspace-dark.png" alt="PromptOptimizerLite 深色模式" width="820" /><br/>
  <sub>深色毛玻璃模式（示例：用「意图梳理与专业润色」重构本应用顶部导航与胶囊栏）</sub>
</p>

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/history-light.png" alt="优化历史面板" /><br/>
      <sub><b>优化历史</b>：记录开发期间的多条优化过程，支持一键载入与同步开关</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/settings-general.png" alt="通用设置面板" /><br/>
      <sub><b>通用设置</b>：自定义全局快捷键（默认 <code>Ctrl+Alt+P</code>）、静默自启与托盘驻留</sub>
    </td>
  </tr>
</table>

## 核心特性

- **高效提示词优化工作台**：顶部模板胶囊一键切换风格（支持鼠标滚轮横向滚动）、流式输出与实时中断、失败时保留上一版结果、Markdown/原文视图切换、一键复制与底部轻量连续微调（支持版本回退）。
- **多协议模型管理（无重型 SDK）**：Rust 原生 `reqwest` + SSE 流式客户端，自动继承 Windows 系统代理、无浏览器 CORS 限制，支持 OpenAI 兼容、Anthropic Claude、Google Gemini 三大协议，支持一键测试连接、拉取远端 `/models` 列表与高级推理参数配置。
- **内置 + 自定义模板**：内置 6 套原创优化模板（默认「深度意图猜测」，其次「意图梳理与专业润色」，另含通用结构化优化、编程与工程任务、写作与深度分析、System Prompt 规范化），支持复制微调、自定义增删改与默认模板设定；未保存切换与删除操作均提供内联确认防误触。
- **优化历史记录**：主页右上角提供「历史」按钮，支持查看、载入工作台、复制、单条删除与二次确认一键清空；「历史」面板与「设置」中的「记录优化历史」开关实时同步。
- **全局快捷键 & 静默自启**：支持自定义全局呼出/隐藏快捷键（默认 `Ctrl+Alt+P`，显式禁用易冲突的 `Alt+Space`，可随时修改/禁用/恢复默认）；支持 Windows 开机自动启动及「自启时静默最小化到托盘」（`--minimized`）。
- **贴心设置中心**：首次启动快速引导接入（可跳过）、4 档正文字号选择（13px–19px）、发送快捷键切换（`Ctrl + Enter` / `Enter`）、生成完成自动复制、记住上次窗口尺寸、关闭窗口行为（最小化到系统托盘 / 直接退出）、版本检查更新与 GitHub 仓库直达。
- **单实例 & 原子化本地配置**：防重复多开，配置带进程内互斥锁与原子重命名保存于 `%APPDATA%\com.wexexortexort.prompt-optimizer-lite\config.json`（含配置版本迁移保护）。

## 本地开发与构建

```bash
# 安装前端依赖
npm install

# 浏览器预览开发
npm run dev

# 前端类型检查与构建
npm run build

# 运行 Rust 后端单元测试
cd src-tauri && cargo test

# 运行流式 Markdown 安全测试
node scripts/test-markdown.mjs

# 启动 Tauri 桌面开发窗口
npm run tauri dev

# 构建 Windows NSIS 安装包
npm run tauri build

# 同步更新三处版本号（package.json / tauri.conf.json / Cargo.toml）
node scripts/sync-version.mjs 0.2.0

# 打标签并推送，自动触发 GitHub Actions 构建并发布 Release
git add -A && git commit -m "chore: release v0.2.0"
git tag -a v0.2.0 -m "PromptOptimizerLite v0.2.0"
git push origin main --tags
```

## 开源协议

本项目基于 [MIT License](LICENSE) 开源。
