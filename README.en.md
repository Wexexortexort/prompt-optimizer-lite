# PromptOptimizerLite

[简体中文](README.md) | **English**

An ultra-lightweight Windows desktop prompt-optimization companion built from scratch with **Tauri v2 (Rust + WebView2)**, **React 19**, **TypeScript**, and **Tailwind CSS v4**.

## Key Features

- **Minimalist Floating Frosted-Glass UI**: Clean borderless companion window (`820 × 400`) with Windows 11 native Acrylic backdrop, selectable glass translucency (`Clear / Standard / Soft`), System/Light/Dark appearance, and Always-on-Top pin toggle.
- **Streamlined Prompt Workspace**: One-click template pill chips across the top, real-time SSE streaming with instant cancellation, Markdown/Raw toggle, one-click copy, and an inline follow-up refinement bar with version rollback.
- **Native Multi-Protocol Model Client (Zero Heavy SDKs)**: Built directly on Rust `reqwest` + `tokio`, inheriting Windows system proxy settings without browser CORS restrictions. Supports OpenAI-compatible endpoints, Anthropic Claude, and Google Gemini, with connection latency testing, remote `/models` discovery, and inference parameter tuning.
- **Built-in & Custom Templates**: Includes 6 clean-room built-in prompt optimization templates (`意图梳理与专业润色` set as default) plus full custom template creation, duplication, editing, and default selection.
- **Optimization History**: Accessible via the titlebar History button next to Settings, supporting browsing, reloading into the workspace, copying, deleting, and clearing, with a recording toggle synced between History and Settings.
- **Focused Settings Hub**: Skippable first-run onboarding, 4 editor font sizes (`13px–19px`), customizable submit shortcut (`Ctrl + Enter` or `Enter`), auto-copy on completion, launch at Windows startup, close-window behavior (minimize to system tray or exit), GitHub Releases update check, and direct repository link.
- **Single-Instance & Atomic Local Config**: Prevents duplicate background instances and stores settings atomically in `%APPDATA%\com.wexexortexort.prompt-optimizer-lite\config.json`.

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
```

## License

Released under the [MIT License](LICENSE).
