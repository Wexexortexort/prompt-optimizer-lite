# PromptOptimizerLite

**简体中文** | [English](README.en.md)

一个从零构建的轻量级 Windows 桌面提示词优化伴侣，基于 **Tauri v2 (Rust + WebView2)** + **React 19 + TypeScript + Tailwind CSS v4**。

## 核心特性

- **极简浮岛毛玻璃界面**：参考桌面效率工具设计，无冗余边框与嵌套标签栏；支持 Windows 11 原生 Acrylic 材质、`通透 / 标准 / 柔和` 三档质感、浅色/深色/跟随系统主题以及窗口置顶。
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
```

## 开源协议

本项目基于 [MIT License](LICENSE) 开源。
