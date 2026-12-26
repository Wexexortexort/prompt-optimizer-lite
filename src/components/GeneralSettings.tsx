import { useEffect, useState } from 'react';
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

const DEFAULT_GLOBAL_SHORTCUT = 'Ctrl+Alt+P';

const GLASS_OPTIONS: { value: GlassStyle; label: string }[] = [
  { value: 'clear', label: '通透' },
  { value: 'standard', label: '标准' },
  { value: 'soft', label: '柔和' },
];

function mapKeyToShortcutToken(e: KeyboardEvent): string | null {
  if (e.code === 'Space' || e.key === ' ') return 'Space';
  if (/^Key([A-Z])$/.test(e.code)) return e.code.slice(3);
  if (/^Digit([0-9])$/.test(e.code)) return e.code.slice(5);
  if (/^F([1-9]|1[0-2])$/.test(e.code)) return e.code;
  if (e.code === 'ArrowUp') return 'Up';
  if (e.code === 'ArrowDown') return 'Down';
  if (e.code === 'ArrowLeft') return 'Left';
  if (e.code === 'ArrowRight') return 'Right';
  const ignored = new Set([
    'Control',
    'Shift',
    'Alt',
    'Meta',
    'OS',
    'CapsLock',
    'Tab',
    'NumLock',
    'ScrollLock',
  ]);
  if (ignored.has(e.key)) return null;
  if (e.key.length === 1 && /^[a-zA-Z0-9`\-=[\]\\;',./]$/.test(e.key)) {
    return e.key.toUpperCase();
  }
  return null;
}

export function GeneralSettings({
  config,
  configPath,
  onUpdateConfig,
}: GeneralSettingsProps) {
  const [copiedPath, setCopiedPath] = useState(false);
  const [recordingShortcut, setRecordingShortcut] = useState(false);
  const [shortcutError, setShortcutError] = useState<string | null>(null);

  useEffect(() => {
    if (!recordingShortcut) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.key === 'Escape') {
        setRecordingShortcut(false);
        setShortcutError(null);
        return;
      }

      const keyToken = mapKeyToShortcutToken(e);
      if (!keyToken) return;

      const mods: string[] = [];
      if (e.ctrlKey) mods.push('Ctrl');
      if (e.altKey) mods.push('Alt');
      if (e.shiftKey) mods.push('Shift');
      if (e.metaKey) mods.push('Super');

      if (mods.length === 0) {
        setShortcutError('请至少配合一个修饰键（Ctrl / Alt / Shift / Win）');
        return;
      }

      if (mods.length === 1 && mods[0] === 'Alt' && keyToken === 'Space') {
        setShortcutError('Alt+Space 与 Windows 系统菜单冲突，请选择其他组合键');
        return;
      }

      const combo = [...mods, keyToken].join('+');
      setRecordingShortcut(false);
      setShortcutError(null);
      void onUpdateConfig({ globalShortcut: combo });
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [recordingShortcut, onUpdateConfig]);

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

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[12.5px] font-medium text-[#1D1D1F] dark:text-white">
                全局呼出快捷键
              </div>
              <div className="text-[11px] text-[#86868B]">
                随时呼出或隐藏主窗口（禁止使用易冲突的 Alt+Space）
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <span
                className={`rounded-md border px-2 py-0.5 font-mono text-[11px] ${
                  recordingShortcut
                    ? 'border-[#0071E3] bg-[#0071E3]/10 text-[#0071E3] dark:border-[#0A84FF] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]'
                    : 'border-black/[0.08] bg-white/60 text-[#1D1D1F] dark:border-white/[0.12] dark:bg-white/[0.08] dark:text-[#F5F5F7]'
                }`}
              >
                {recordingShortcut
                  ? '请按下组合键…'
                  : config.globalShortcut || '已禁用'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setShortcutError(null);
                  setRecordingShortcut((v) => !v);
                }}
                className="apple-glass-input rounded-md px-2 py-1 text-[11px] font-medium hover:bg-white dark:hover:bg-white/[0.14]"
              >
                {recordingShortcut ? '取消录制' : '修改快捷键'}
              </button>
              {config.globalShortcut && !recordingShortcut && (
                <button
                  type="button"
                  onClick={() => {
                    setShortcutError(null);
                    void onUpdateConfig({ globalShortcut: null });
                  }}
                  className="rounded-md px-1.5 py-1 text-[11px] text-[#6E6E73] hover:bg-black/[0.05] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:bg-white/[0.08] dark:hover:text-white"
                >
                  禁用
                </button>
              )}
              {config.globalShortcut !== DEFAULT_GLOBAL_SHORTCUT && !recordingShortcut && (
                <button
                  type="button"
                  onClick={() => {
                    setShortcutError(null);
                    void onUpdateConfig({ globalShortcut: DEFAULT_GLOBAL_SHORTCUT });
                  }}
                  className="rounded-md px-1.5 py-1 text-[11px] text-[#0071E3] hover:bg-[#0071E3]/10 dark:text-[#0A84FF] dark:hover:bg-[#0A84FF]/15"
                >
                  默认
                </button>
              )}
            </div>
          </div>
          {shortcutError && (
            <p className="rounded-md bg-rose-500/12 px-2 py-1 text-[11px] text-rose-700 dark:text-rose-300">
              {shortcutError}
            </p>
          )}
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

        <div className="flex items-center justify-between gap-3 pl-3">
          <div>
            <div className="text-[12px] font-medium text-[#1D1D1F]/90 dark:text-white/90">
              自启时静默最小化到托盘
            </div>
            <div className="text-[10.5px] text-[#86868B]">
              {config.autoStart
                ? '下次登录时以后台托盘静默启动，不弹出主窗口'
                : '开启「开机自动启动」后生效；启动时不弹出主窗口'}
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={config.autoStartMinimized}
            onClick={() =>
              void onUpdateConfig({ autoStartMinimized: !config.autoStartMinimized })
            }
            className={`relative h-5 w-9 shrink-0 rounded-full transition ${
              config.autoStartMinimized
                ? 'bg-[#0071E3] dark:bg-[#0A84FF]'
                : 'bg-black/20 dark:bg-white/20'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                config.autoStartMinimized ? 'translate-x-4' : 'translate-x-0'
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
