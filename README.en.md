<div align="center">

# PromptOptimizerLite

[简体中文](README.md) | **English**

An ultra-lightweight Windows desktop prompt-optimization companion<br/>
Built from scratch with **Tauri v2 (Rust + WebView2)**, **React 19**, **TypeScript**, and **Tailwind CSS v4**

[![Release](https://img.shields.io/github/v/release/Wexexortexort/prompt-optimizer-lite?style=flat-square&color=0071E3)](https://github.com/Wexexortexort/prompt-optimizer-lite/releases/latest)
[![Platform](https://img.shields.io/badge/Platform-Windows%2010%2F11%20x64-0078D6?style=flat-square)](#download)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-24C8D8?style=flat-square)](https://v2.tauri.app/)
[![License](https://img.shields.io/github/license/Wexexortexort/prompt-optimizer-lite?style=flat-square)](LICENSE)

<br/>

<img src="docs/screenshots/workspace-light.png" alt="PromptOptimizerLite light frosted-glass workspace" width="820" />

</div>

## Dogfooding Example: Optimizing Prompts Used to Build This App

While developing PromptOptimizerLite, the default **Deep Intent Inference (`深度意图猜测`)** template turned a casual spoken requirement into a crisp, well-bounded spec ready for an AI coding assistant:

> **Raw Input**  
> 帮我做个 Windows 桌面端提示词优化工具，别用 Electron 太重了，窗口小一点有毛玻璃质感，能随时按快捷键呼出，但别用 Alt+Space 太容易冲突，开机自启最好静默缩到托盘里  
> *(Build me a lightweight Windows prompt optimizer—not Electron—compact frosted-glass window, global hotkey but not Alt+Space, and silent auto-start minimized to tray.)*

> **Optimized Output (`深度意图猜测`)**
> - **Core Goal**: Build an ultra-lightweight Windows desktop prompt-optimization floating companion—always ready with minimal resource usage.
> - **Lightweight Stack**: Skip Electron; use Tauri + built-in WebView2 to minimize binary size and memory.
> - **Compact Frosted Glass**: Borderless floating window with translucent material that stays unobtrusive at the edge.
> - **Conflict-Free Hotkey**: User-configurable global toggle shortcut; block `Alt+Space` and allow disabling anytime.
> - **Silent Auto-Start**: Launch at login with `--minimized` straight to the system tray without popping up the main window.

## Download

Get the latest Windows build from [GitHub Releases](https://github.com/Wexexortexort/prompt-optimizer-lite/releases/latest):

- **`PromptOptimizerLite_<version>_x64-setup.exe`** (recommended): Standard Windows x64 installer (current-user install, Simplified Chinese & English UI).
- **`PromptOptimizerLite_<version>_x64-portable.exe`**: Single-file portable executable (requires WebView2 Runtime, preinstalled on most Windows 10/11 systems).
- **`SHA256SUMS.txt`**: SHA-256 checksums for both binaries.

## Prerequisites & Model API Setup

> **This app does not bundle any model quota or route requests through a third-party proxy.** Before optimizing prompts, provide your own API key (BYOK) or connect a local model server (no key required).

- **Supported protocols & 12 built-in presets**:
  - **OpenAI-compatible**: OpenAI, DeepSeek, Grok, Zhipu GLM, SiliconFlow, OpenRouter, MiniMax, and any custom OpenAI-compatible endpoint;
  - **Native protocols**: Anthropic Claude and Google Gemini;
  - **Local models (no key required)**: Ollama (`http://localhost:11434/v1`) and LM Studio (`http://localhost:1234/v1`).
- **Quick setup**:
  1. Follow the skippable onboarding prompt on first launch;
  2. Anytime later, click **Add more models…** in the top model dropdown or open **Settings → Models**;
  3. Pick a preset, paste your API key (leave empty for local servers), optionally click **Fetch** to load remote `/models`, and run **Test** to verify connectivity.
- **Privacy & proxy**: API keys are stored strictly locally in `%APPDATA%\com.wexexortexort.prompt-optimizer-lite\config.json`. All requests are sent directly from the Rust backend and inherit Windows system proxy settings.

## More Screenshots

<p align="center">
  <img src="docs/screenshots/workspace-dark.png" alt="PromptOptimizerLite dark mode" width="820" /><br/>
  <sub>Dark frosted-glass mode (example: refining the app's own header and template chip bar with <code>意图梳理与专业润色</code>)</sub>
</p>

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/history-light.png" alt="Optimization history panel" /><br/>
      <sub><b>Optimization History</b>: Browse past refinements, reload into workspace, and toggle recording</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/settings-general.png" alt="General settings panel" /><br/>
      <sub><b>General Settings</b>: Configurable global shortcut (<code>Ctrl+Alt+P</code>), silent auto-start, and tray behavior</sub>
    </td>
  </tr>
</table>

## Key Features

- **Streamlined Prompt Workspace**: One-click template pill chips across the top (with mouse-wheel horizontal scroll), real-time SSE streaming with instant cancellation, previous output preserved on failure, Markdown/Raw toggle, one-click copy, and an inline follow-up refinement bar with version rollback.
- **Native Multi-Protocol Model Client (Zero Heavy SDKs)**: Built directly on Rust `reqwest` + `tokio`, inheriting Windows system proxy settings without browser CORS restrictions. Supports OpenAI-compatible endpoints, Anthropic Claude, and Google Gemini, with connection latency testing, remote `/models` discovery, and inference parameter tuning.
- **Built-in & Custom Templates**: Includes 6 clean-room built-in prompt optimization templates (`深度意图猜测` as default #1, `意图梳理与专业润色` as #2, plus general structured, coding, writing, and System Prompt normalization), with duplication, editing, default selection, unsaved-change guards, and inline delete confirmation.
- **Optimization History**: Accessible via the titlebar History button next to Settings, supporting browsing, reloading into the workspace, copying, single delete, and two-click clear all, with a recording toggle synced between History and Settings.
- **Global Shortcut & Silent Auto-Start**: Configurable global toggle shortcut (default `Ctrl+Alt+P`; `Alt+Space` is explicitly blocked to avoid Windows conflicts; customizable, disableable, and resettable). Supports Windows startup registration with optional silent launch minimized to tray (`--minimized`).
- **Focused Settings Hub**: Skippable first-run onboarding, 4 editor font sizes (`13px–19px`), customizable submit shortcut (`Ctrl + Enter` or `Enter`), auto-copy on completion, remembered window size, close-window behavior (minimize to system tray or exit), GitHub Releases update check, and direct repository link.
- **Single-Instance & Atomic Local Config**: Prevents duplicate background instances and stores settings atomically (with lock + retry + versioned config migration) in `%APPDATA%\com.wexexortexort.prompt-optimizer-lite\config.json`.

## Development & Build

```bash
# Install frontend dependencies
npm install

# Run Vite preview in browser
npm run dev

# Type-check and build frontend
npm run build

# Run Rust backend unit tests
cd src-tauri && cargo test

# Run streaming Markdown parser tests
node scripts/test-markdown.mjs

# Launch Tauri desktop window in dev mode
npm run tauri dev

# Build Windows NSIS installer
npm run tauri build

# Sync version across package.json, tauri.conf.json, and Cargo.toml
node scripts/sync-version.mjs 0.2.0

# Tag and push to trigger GitHub Actions Windows build & Release publishing
git add -A && git commit -m "chore: release v0.2.0"
git tag -a v0.2.0 -m "PromptOptimizerLite v0.2.0"
git push origin main --tags
```

## License

Released under the [MIT License](LICENSE).
