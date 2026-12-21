import { useState } from 'react';
import type {
  AppConfig,
  CloseBehavior,
  FontSizeMode,
  GlassStyle,
  RenderMode,
  SubmitShortcut,
  ThemeMode,
} from '../types';
import { CheckIcon, CopyIcon } from './Icons';

interface GeneralSettingsProps {
  config: AppConfig;
  configPath: string;
  onUpdateConfig: (partial: Partial<AppConfig>) => Promise<void>;
}

const FONT_SIZE_OPTIONS: { value: FontSizeMode; label: string; px: string }[] = [
  { value: 'sm', label: '小', px: '13px' },
  { value: 'md', label: '标准', px: '15px' },
  { value: 'lg', label: '大', px: '17px' },
  { value: 'xl', label: '特大', px: '19px' },
];

const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'system', label: '跟随系统' },
  { value: 'light', label: '浅色' },
  { value: 'dark', label: '深色' },
];

const GLASS_OPTIONS: { value: GlassStyle; label: string }[] = [
  { value: 'clear', label: '通透' },
  { value: 'standard', label: '标准' },
  { value: 'soft', label: '柔和' },
];

export function GeneralSettings({
  config,
  configPath,
  onUpdateConfig,
}: GeneralSettingsProps) {
  const [copiedPath, setCopiedPath] = useState(false);

  const handleCopyPath = async () => {
    if (!configPath) return;
    try {
      await navigator.clipboard.writeText(configPath);
      setCopiedPath(true);
      setTimeout(() => setCopiedPath(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="h-full space-y-2.5 overflow-y-auto p-3.5">
      {/* Typography & Font Size */}
      <div className="apple-glass-surface rounded-xl p-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[12.5px] font-medium text-[#1D1D1F] dark:text-white">
              编辑器与输出字号
            </div>
            <div className="text-[11px] text-[#86868B]">
              默认标准 15px，实时预览正文字体大小
            </div>
          </div>
          <div className="flex shrink-0 rounded-lg bg-black/[0.05] p-0.5 dark:bg-white/[0.08]">
            {FONT_SIZE_OPTIONS.map((opt) => {
              const active = config.fontSize === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => void onUpdateConfig({ fontSize: opt.value })}
                  className={`rounded-[6px] px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? 'bg-white text-[#1D1D1F] shadow-2xs dark:bg-white/[0.2] dark:text-white'
                      : 'text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
        <div
          style={{ fontSize: 'var(--editor-font-size)' }}
          className="mt-2 rounded-lg border border-black/[0.06] bg-white/35 px-2.5 py-1.5 text-[#1D1D1F] dark:border-white/[0.08] dark:bg-black/20 dark:text-[#E5E5EA]"
        >
          字号预览：把原始想法打磨成结构清晰的高质量 Prompt（{FONT_SIZE_OPTIONS.find((o) => o.value === config.fontSize)?.px || '15px'}）
        </div>
      </div>

      {/* Appearance & Glass Material */}
      <div className="apple-glass-surface space-y-2.5 rounded-xl p-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[12.5px] font-medium text-[#1D1D1F] dark:text-white">外观主题</div>
            <div className="text-[11px] text-[#86868B]">支持跟随 Windows 深浅模式</div>
          </div>
          <div className="flex shrink-0 rounded-lg bg-black/[0.05] p-0.5 dark:bg-white/[0.08]">
            {THEME_OPTIONS.map((opt) => {
              const active = config.theme === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => void onUpdateConfig({ theme: opt.value })}
                  className={`rounded-[6px] px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? 'bg-white text-[#1D1D1F] shadow-2xs dark:bg-white/[0.2] dark:text-white'
                      : 'text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="h-px bg-black/[0.06] dark:bg-white/[0.08]" />

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[12.5px] font-medium text-[#1D1D1F] dark:text-white">毛玻璃质感</div>
            <div className="text-[11px] text-[#86868B]">
              需 Windows「设置 → 个性化 → 颜色 → 透明效果」开启以透视桌面壁纸
            </div>
          </div>
          <div className="flex shrink-0 rounded-lg bg-black/[0.05] p-0.5 dark:bg-white/[0.08]">
            {GLASS_OPTIONS.map((opt) => {
              const active = config.glassStyle === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => void onUpdateConfig({ glassStyle: opt.value })}
                  className={`rounded-[6px] px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? 'bg-white text-[#1D1D1F] shadow-2xs dark:bg-white/[0.2] dark:text-white'
                      : 'text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Companion Behavior */}
      <div className="apple-glass-surface space-y-2.5 rounded-xl p-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[12.5px] font-medium text-[#1D1D1F] dark:text-white">窗口始终置顶</div>
            <div className="text-[11px] text-[#86868B]">方便在写作、编码或对话窗口旁随时呼出使用</div>
          </div>
          <button
            type="button"
            onClick={() => void onUpdateConfig({ alwaysOnTop: !config.alwaysOnTop })}
            className={`relative h-5 w-9 shrink-0 rounded-full transition ${
              config.alwaysOnTop ? 'bg-[#0071E3] dark:bg-[#0A84FF]' : 'bg-black/20 dark:bg-white/20'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                config.alwaysOnTop ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="h-px bg-black/[0.06] dark:bg-white/[0.08]" />

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[12.5px] font-medium text-[#1D1D1F] dark:text-white">发送快捷键</div>
            <div className="text-[11px] text-[#86868B]">选择触发优化的按键方式</div>
          </div>
          <div className="flex shrink-0 rounded-lg bg-black/[0.05] p-0.5 dark:bg-white/[0.08]">
            {(
              [
                { value: 'ctrl_enter', label: 'Ctrl + Enter' },
                { value: 'enter', label: 'Enter' },
              ] as { value: SubmitShortcut; label: string }[]
            ).map((opt) => {
              const active = config.submitShortcut === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => void onUpdateConfig({ submitShortcut: opt.value })}
                  className={`rounded-[6px] px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? 'bg-white text-[#1D1D1F] shadow-2xs dark:bg-white/[0.2] dark:text-white'
                      : 'text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="h-px bg-black/[0.06] dark:bg-white/[0.08]" />

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[12.5px] font-medium text-[#1D1D1F] dark:text-white">生成完成自动复制</div>
            <div className="text-[11px] text-[#86868B]">优化完成后自动写入剪贴板，省去一次点击</div>
          </div>
          <button
            type="button"
            onClick={() => void onUpdateConfig({ autoCopy: !config.autoCopy })}
            className={`relative h-5 w-9 shrink-0 rounded-full transition ${
              config.autoCopy ? 'bg-[#0071E3] dark:bg-[#0A84FF]' : 'bg-black/20 dark:bg-white/20'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                config.autoCopy ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="h-px bg-black/[0.06] dark:bg-white/[0.08]" />

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[12.5px] font-medium text-[#1D1D1F] dark:text-white">记录优化历史</div>
            <div className="text-[11px] text-[#86868B]">与主页「历史」面板开关保持同步，最多保留最近 100 条</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={config.recordHistory}
            onClick={() => void onUpdateConfig({ recordHistory: !config.recordHistory })}
            className={`relative h-5 w-9 shrink-0 rounded-full transition ${
              config.recordHistory ? 'bg-[#0071E3] dark:bg-[#0A84FF]' : 'bg-black/20 dark:bg-white/20'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                config.recordHistory ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="h-px bg-black/[0.06] dark:bg-white/[0.08]" />

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[12.5px] font-medium text-[#1D1D1F] dark:text-white">开机自动启动</div>
            <div className="text-[11px] text-[#86868B]">登录 Windows 后自动启动 PromptOptimizerLite</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={config.autoStart}
            onClick={() => void onUpdateConfig({ autoStart: !config.autoStart })}
            className={`relative h-5 w-9 shrink-0 rounded-full transition ${
              config.autoStart ? 'bg-[#0071E3] dark:bg-[#0A84FF]' : 'bg-black/20 dark:bg-white/20'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                config.autoStart ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="h-px bg-black/[0.06] dark:bg-white/[0.08]" />

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[12.5px] font-medium text-[#1D1D1F] dark:text-white">关闭窗口行为</div>
            <div className="text-[11px] text-[#86868B]">点击右上角关闭按钮后的动作</div>
          </div>
          <div className="flex shrink-0 rounded-lg bg-black/[0.05] p-0.5 dark:bg-white/[0.08]">
            {(
              [
                { value: 'tray', label: '最小化到托盘' },
                { value: 'exit', label: '直接退出' },
              ] as { value: CloseBehavior; label: string }[]
            ).map((opt) => {
              const active = config.closeBehavior === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => void onUpdateConfig({ closeBehavior: opt.value })}
                  className={`rounded-[6px] px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? 'bg-white text-[#1D1D1F] shadow-2xs dark:bg-white/[0.2] dark:text-white'
                      : 'text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="h-px bg-black/[0.06] dark:bg-white/[0.08]" />

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[12.5px] font-medium text-[#1D1D1F] dark:text-white">默认输出视图</div>
            <div className="text-[11px] text-[#86868B]">Markdown 排版渲染或纯文本源码</div>
          </div>
          <div className="flex shrink-0 rounded-lg bg-black/[0.05] p-0.5 dark:bg-white/[0.08]">
            {(
              [
                { value: 'markdown', label: '渲染' },
                { value: 'raw', label: '原文' },
              ] as { value: RenderMode; label: string }[]
            ).map((opt) => {
              const active = config.defaultRenderMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => void onUpdateConfig({ defaultRenderMode: opt.value })}
                  className={`rounded-[6px] px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? 'bg-white text-[#1D1D1F] shadow-2xs dark:bg-white/[0.2] dark:text-white'
                      : 'text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Config Path */}
      {configPath && (
        <div className="apple-glass-surface flex items-center justify-between gap-2 rounded-xl px-3 py-2">
          <div className="min-w-0">
            <div className="text-[10.5px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
              本地配置文件
            </div>
            <div className="truncate font-mono text-[11px] text-[#86868B]">{configPath}</div>
          </div>
          <button
            type="button"
            onClick={() => void handleCopyPath()}
            className="apple-glass-input inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium"
          >
            {copiedPath ? (
              <CheckIcon className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <CopyIcon className="h-3 w-3" />
            )}
            {copiedPath ? '已复制' : '复制路径'}
          </button>
        </div>
      )}
    </div>
  );
}
