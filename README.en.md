# PromptOptimizerLite

[简体中文](README.md) | **English**

An ultra-lightweight Windows desktop prompt-optimization companion built from scratch with **Tauri v2 (Rust + WebView2)**, **React 19**, **TypeScript**, and **Tailwind CSS v4**.

## Download

Get the latest Windows build from [GitHub Releases](https://github.com/Wexexortexort/prompt-optimizer-lite/releases/latest):

- **`PromptOptimizerLite_<version>_x64-setup.exe`** (recommended): Standard Windows x64 installer (current-user install, Simplified Chinese & English UI).
- **`PromptOptimizerLite_<version>_x64-portable.exe`**: Single-file portable executable (requires WebView2 Runtime, preinstalled on most Windows 10/11 systems).
- **`SHA256SUMS.txt`**: SHA-256 checksums for both binaries.

## Key Features

- **Minimalist Floating Frosted-Glass UI**: Clean borderless companion window (`820 × 400`) with Windows 11 native Acrylic backdrop, selectable glass translucency (`Clear / Standard / Soft`), System/Light/Dark appearance, and Always-on-Top pin toggle.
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
