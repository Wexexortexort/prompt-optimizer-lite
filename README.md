# Prompt Optimizer Lite

一个从零构建的极致轻量级 Windows 桌面端提示词优化工具，基于 **Tauri v2 (Rust + WebView2)** + **React 19 + TypeScript + Tailwind CSS v4**。

## 核心能力

- **统一提示词优化工作台**：紧凑左右双栏，流式输出、实时中断、Markdown/原文切换、一键复制、轻量迭代微调与版本回退。
- **内置 + 自定义模板管理**：内置 5 套原创结构化优化模板，支持新增、编辑、复制、删除与默认模板设置。
- **全协议模型管理（无重型 SDK）**：Rust 原生 `reqwest` + SSE 流式客户端，自动继承 Windows 系统代理、无浏览器 CORS 限制，支持 OpenAI 兼容 / Anthropic Claude / Google Gemini 三大协议、一键测试连接、拉取 `/models` 列表与推理参数配置。
- **极简本地持久化**：单一原子化 JSON 配置文件保存于 `%APPDATA%\prompt-optimizer-lite\config.json`。

## 开发与构建命令

```bash
# 安装前端依赖
npm install

# 前端开发预览（浏览器）
npm run dev

# 构建前端并校检 TypeScript
npm run build

# 运行 Rust 后端单元测试
cd src-tauri && cargo test

# 启动 Tauri 桌面开发窗口
npm run tauri dev

# 构建 Windows NSIS 轻量安装包
npm run tauri build
```

## Windows 实测对比基线

| 指标 | PromptOptimizer 2.19.0 (Electron 44) | Prompt Optimizer Lite (Tauri v2) | 变化幅度 |
| --- | ---: | ---: | ---: |
| 安装目录 / 单可执行文件 | 453.57 MB | **3.99 MB** (单文件) | **-99.1%** |
| NSIS 安装包体积 | 128.00 MB | **1.57 MB** | **-98.8%** |
| 空载私有内存 (Private) | 416.20 MB | **200.20 MB** | **-51.9%** |
| 空载工作集内存 (Working Set) | 614.10 MB | **405.55 MB** | **-34.0%** |
| 配置与缓存目录 | 136.74 MB | **85.19 MB** (含 WebView2 缓存，配置文件 < 10 KB) | **-37.7%** |
| 进程数 (含浏览器/WebView2 子进程) | 4 | 7 (`prompt-optimizer-lite.exe` 仅 10.12 MB 私有内存 + 6 个 WebView2 共享子进程) | 单实例锁生效 |

可使用 `powershell -ExecutionPolicy Bypass -File scripts/benchmark-win.ps1` 自动采集并生成对比报告。
