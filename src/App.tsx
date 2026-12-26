import { useCallback, useEffect, useState } from 'react';
import {
  addHistoryEntry,
  clearHistoryEntries,
  closeWindow,
  deleteHistoryEntry,
  loadAppState,
  loadHistory,
  minimizeWindow,
  saveAppConfig,
  setAutoStartEnabled,
  setCloseBehaviorMode,
  setGlobalShortcut,
  syncWindowAlwaysOnTop,
  syncWindowTheme,
  toggleMaximizeWindow,
} from './api/tauri';
import { GlassDropdown } from './components/GlassDropdown';
import { HistoryView } from './components/HistoryView';
import {
  BrandMarkIcon,
  CloseIcon,
  HistoryIcon,
  MinusIcon,
  PinIcon,
  SettingsIcon,
  SquareIcon,
} from './components/Icons';
import { OnboardingOverlay } from './components/OnboardingOverlay';
import { OptimizeWorkspace } from './components/OptimizeWorkspace';
import { SettingsView, type SettingsSection } from './components/SettingsView';
import type { AppConfig, FontSizeMode, HistoryEntry, ModelConfig, PromptTemplate } from './types';

type ActivePanel = 'optimize' | 'history' | 'settings';

const FONT_SIZE_PX: Record<FontSizeMode, string> = {
  sm: '13px',
  md: '15px',
  lg: '17px',
  xl: '19px',
};

export function App() {
  const [panel, setPanel] = useState<ActivePanel>('optimize');
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('general');

  const [config, setConfig] = useState<AppConfig | null>(null);
  const [templates, setTemplates] = useState<PromptTemplate[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loadHistoryRequest, setLoadHistoryRequest] = useState<{
    nonce: number;
    entry: HistoryEntry;
  } | null>(null);
  const [configPath, setConfigPath] = useState('');
  const [defaultBuiltinTemplateId, setDefaultBuiltinTemplateId] = useState('builtin-deep-intent');
  const [selectedModelId, setSelectedModelId] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState('builtin-deep-intent');
  const [toast, setToast] = useState<{ text: string; isError: boolean } | null>(null);

  const notify = useCallback((text: string, isError = false) => {
    setToast({ text, isError });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 2800);
  }, []);

  useEffect(() => {
    void loadAppState()
      .then((payload) => {
        setConfig(payload.config);
        setTemplates(payload.templates);
        setConfigPath(payload.configPath);
        setDefaultBuiltinTemplateId(payload.defaultBuiltinTemplateId || 'builtin-deep-intent');
        const enabledModels = payload.config.models.filter((m) => m.enabled);
        const defaultM =
          (payload.config.defaultModelId &&
          enabledModels.some((m) => m.id === payload.config.defaultModelId)
            ? payload.config.defaultModelId
            : enabledModels[0]?.id) || '';
        const defaultT =
          (payload.config.defaultTemplateId &&
          payload.templates.some((t) => t.id === payload.config.defaultTemplateId)
            ? payload.config.defaultTemplateId
            : payload.templates.some((t) => t.id === payload.defaultBuiltinTemplateId)
              ? payload.defaultBuiltinTemplateId
              : payload.templates[0]?.id) || 'builtin-deep-intent';
        setSelectedModelId(defaultM);
        setSelectedTemplateId(defaultT);
        void syncWindowTheme(payload.config.theme || 'system');
        void syncWindowAlwaysOnTop(Boolean(payload.config.alwaysOnTop));
      })
      .catch((err) => {
        notify(err instanceof Error ? err.message : String(err), true);
      });

    void loadHistory()
      .then(setHistory)
      .catch(() => {});
  }, [notify]);

  const theme = config?.theme || 'system';
  const fontSize = config?.fontSize || 'md';
  const glassStyle = config?.glassStyle || 'standard';

  useEffect(() => {
    const applyTheme = () => {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const isDark = theme === 'dark' || (theme === 'system' && prefersDark);
      document.documentElement.classList.toggle('dark', isDark);
    };
    applyTheme();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', applyTheme);
    return () => mq.removeEventListener('change', applyTheme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--editor-font-size',
      FONT_SIZE_PX[fontSize] || '15px',
    );
  }, [fontSize]);

  useEffect(() => {
    document.documentElement.setAttribute('data-glass', glassStyle);
  }, [glassStyle]);

  const persistConfig = async (nextConfig: AppConfig) => {
    try {
      const payload = await saveAppConfig(nextConfig);
      setConfig(payload.config);
      setTemplates(payload.templates);
      setConfigPath(payload.configPath);
      if (payload.defaultBuiltinTemplateId) {
        setDefaultBuiltinTemplateId(payload.defaultBuiltinTemplateId);
      }
      return payload;
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), true);
      return null;
    }
  };

  const handleUpdateGeneralConfig = async (partial: Partial<AppConfig>) => {
    if (!config) return;
    let next = { ...config, ...partial };
    if (partial.theme !== undefined) {
      void syncWindowTheme(partial.theme);
    }
    if (partial.alwaysOnTop !== undefined) {
      void syncWindowAlwaysOnTop(partial.alwaysOnTop);
    }
    if (partial.autoStart !== undefined) {
      try {
        const applied = await setAutoStartEnabled(partial.autoStart, next.autoStartMinimized);
        next = { ...next, autoStart: applied };
        notify(
          applied
            ? next.autoStartMinimized
              ? '已开启开机自启（静默最小化到托盘）'
              : '已开启开机自动启动'
            : '已关闭开机自动启动',
        );
      } catch (err) {
        notify(err instanceof Error ? err.message : String(err), true);
        return;
      }
    } else if (partial.autoStartMinimized !== undefined && config.autoStart) {
      try {
        await setAutoStartEnabled(true, partial.autoStartMinimized);
        notify(
          partial.autoStartMinimized
            ? '开机自启将静默最小化到托盘'
            : '开机自启将直接显示主窗口',
        );
      } catch (err) {
        notify(err instanceof Error ? err.message : String(err), true);
        return;
      }
    }
    if (partial.globalShortcut !== undefined) {
      try {
        const applied = await setGlobalShortcut(partial.globalShortcut);
        next = { ...next, globalShortcut: applied };
        notify(applied ? `全局快捷键已设为 ${applied}` : '已禁用全局快捷键');
      } catch (err) {
        notify(err instanceof Error ? err.message : String(err), true);
        return;
      }
    }
    if (partial.closeBehavior !== undefined) {
      try {
        await setCloseBehaviorMode(partial.closeBehavior);
        notify(
          partial.closeBehavior === 'tray'
            ? '关闭窗口将最小化至系统托盘'
            : '关闭窗口将直接退出程序',
        );
      } catch (err) {
        notify(err instanceof Error ? err.message : String(err), true);
        return;
      }
    }
    await persistConfig(next);
  };

  const handleSaveModels = async (models: ModelConfig[], defaultModelId: string | null) => {
    if (!config) return;
    await persistConfig({
      ...config,
      models,
      defaultModelId,
      onboardingCompleted: true,
    });
    if (!models.some((m) => m.id === selectedModelId && m.enabled)) {
      setSelectedModelId(defaultModelId || models.find((m) => m.enabled)?.id || '');
    }
  };

  const handleSaveCustomTemplates = async (
    customTemplates: PromptTemplate[],
    defaultTemplateId: string | null,
  ) => {
    if (!config) return;
    const payload = await persistConfig({ ...config, customTemplates, defaultTemplateId });
    if (payload && !payload.templates.some((t) => t.id === selectedTemplateId)) {
      setSelectedTemplateId(
        (defaultTemplateId && payload.templates.some((t) => t.id === defaultTemplateId)
          ? defaultTemplateId
          : payload.defaultBuiltinTemplateId || payload.templates[0]?.id) || '',
      );
    }
  };

  const handleRecordHistory = useCallback(
    (entry: HistoryEntry) => {
      void addHistoryEntry(entry)
        .then(setHistory)
        .catch((err) => {
          notify(err instanceof Error ? err.message : String(err), true);
        });
    },
    [notify],
  );

  const handleDeleteHistory = async (id: string) => {
    try {
      const next = await deleteHistoryEntry(id);
      setHistory(next);
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), true);
    }
  };

  const handleClearHistory = async () => {
    try {
      await clearHistoryEntries();
      setHistory([]);
      notify('已清空优化历史');
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), true);
    }
  };

  const handleLoadHistoryEntry = (entry: HistoryEntry) => {
    setLoadHistoryRequest({ nonce: Date.now(), entry });
    setPanel('optimize');
    notify('已载入历史记录');
  };

  const openSettingsAt = (section: SettingsSection) => {
    setSettingsSection(section);
    setPanel('settings');
  };

  const showOnboarding =
    config !== null && !config.onboardingCompleted && config.models.length === 0;

  const enabledModels = config ? config.models.filter((m) => m.enabled) : [];
  const activeModelId =
    enabledModels.find((m) => m.id === selectedModelId)?.id || enabledModels[0]?.id || '';
  const modelOptions = enabledModels.map((m) => ({
    id: m.id,
    label: `${m.name} · ${m.model}`,
    sublabel: m.baseUrl,
  }));

  return (
    <div className="apple-glass-shell apple-glass-ambient flex h-screen flex-col overflow-hidden border border-black/[0.08] text-[#1D1D1F] dark:border-white/[0.12] dark:text-[#F5F5F7]">
      {/* RewriteBar-Style Unified Titlebar */}
      <header className="flex h-10 shrink-0 items-center gap-2 border-b border-black/[0.06] px-3 select-none dark:border-white/[0.08]">
        <div
          data-tauri-drag-region
          className="flex shrink-0 items-center gap-2 pr-1"
        >
          <BrandMarkIcon className="h-[18px] w-[18px] text-[#1D1D1F] dark:text-[#F5F5F7]" />
          <span className="text-[12.5px] font-semibold tracking-tight">
            PromptOptimizerLite
          </span>
        </div>

        {/* Header Model Switcher Pill (only shown on main Optimize view) */}
        {config && panel === 'optimize' && (
          <GlassDropdown
            value={activeModelId}
            options={modelOptions}
            placeholder="添加模型…"
            footerActionLabel="添加更多模型…"
            onFooterAction={() => openSettingsAt('models')}
            onChange={setSelectedModelId}
            className="w-[210px] shrink-0"
          />
        )}

        <div data-tauri-drag-region className="h-full flex-1" />

        {/* Right Utility Icons: Pin + History + Settings Gear + Window Controls */}
        <div className="flex shrink-0 items-center gap-1">
          {config && (
            <button
              type="button"
              onClick={() => void handleUpdateGeneralConfig({ alwaysOnTop: !config.alwaysOnTop })}
              title={config.alwaysOnTop ? '取消窗口置顶' : '窗口置顶'}
              className={`inline-flex h-6 w-6 items-center justify-center rounded-md transition ${
                config.alwaysOnTop
                  ? 'bg-[#0071E3]/15 text-[#0071E3] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]'
                  : 'text-[#5E5E63] hover:bg-black/[0.06] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:bg-white/[0.1] dark:hover:text-white'
              }`}
            >
              <PinIcon className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setPanel((p) => (p === 'history' ? 'optimize' : 'history'))}
            title={panel === 'history' ? '返回优化' : '优化历史'}
            className={`inline-flex h-6 w-6 items-center justify-center rounded-md transition ${
              panel === 'history'
                ? 'bg-[#0071E3] text-white dark:bg-[#0A84FF]'
                : 'text-[#5E5E63] hover:bg-black/[0.06] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:bg-white/[0.1] dark:hover:text-white'
            }`}
          >
            <HistoryIcon className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setPanel((p) => (p === 'settings' ? 'optimize' : 'settings'))}
            title={panel === 'settings' ? '关闭设置' : '设置（通用 / 模型 / 模板 / 关于）'}
            className={`inline-flex h-6 w-6 items-center justify-center rounded-md transition ${
              panel === 'settings'
                ? 'bg-[#0071E3] text-white dark:bg-[#0A84FF]'
                : 'text-[#5E5E63] hover:bg-black/[0.06] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:bg-white/[0.1] dark:hover:text-white'
            }`}
          >
            <SettingsIcon className="h-3.5 w-3.5" />
          </button>

          <div className="mx-0.5 h-3.5 w-px bg-black/[0.08] dark:bg-white/[0.1]" />

          <button
            type="button"
            onClick={() => void minimizeWindow()}
            title="最小化"
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#5E5E63] transition hover:bg-black/[0.06] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:bg-white/[0.1] dark:hover:text-white"
          >
            <MinusIcon />
          </button>
          <button
            type="button"
            onClick={() => void toggleMaximizeWindow()}
            title="最大化 / 还原"
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#5E5E63] transition hover:bg-black/[0.06] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:bg-white/[0.1] dark:hover:text-white"
          >
            <SquareIcon />
          </button>
          <button
            type="button"
            onClick={() => void closeWindow()}
            title="关闭"
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#5E5E63] transition hover:bg-rose-500/90 hover:text-white dark:text-[#A1A1A6] dark:hover:bg-rose-500/90 dark:hover:text-white"
          >
            <CloseIcon />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative min-h-0 flex-1">
        {!config ? (
          <div className="flex h-full items-center justify-center text-xs text-[#86868B]">
            正在加载配置...
          </div>
        ) : (
          <>
            <div className={panel === 'optimize' ? 'h-full' : 'hidden'}>
              <OptimizeWorkspace
                models={config.models}
                templates={templates}
                selectedModelId={selectedModelId}
                selectedTemplateId={selectedTemplateId}
                submitShortcut={config.submitShortcut}
                autoCopy={config.autoCopy}
                defaultRenderMode={config.defaultRenderMode}
                recordHistory={config.recordHistory}
                loadHistoryRequest={loadHistoryRequest}
                onRecordHistory={handleRecordHistory}
                onSelectTemplate={setSelectedTemplateId}
                onOpenModelSettings={() => openSettingsAt('models')}
                onOpenTemplateSettings={() => openSettingsAt('templates')}
                onNotify={notify}
              />
            </div>

            {panel === 'history' && (
              <HistoryView
                entries={history}
                recordHistory={config.recordHistory}
                onToggleRecordHistory={(enabled) =>
                  handleUpdateGeneralConfig({ recordHistory: enabled })
                }
                onDeleteEntry={handleDeleteHistory}
                onClearAll={handleClearHistory}
                onLoadEntry={handleLoadHistoryEntry}
                onBackToOptimize={() => setPanel('optimize')}
              />
            )}

            {panel === 'settings' && (
              <SettingsView
                section={settingsSection}
                onChangeSection={setSettingsSection}
                onBackToOptimize={() => setPanel('optimize')}
                config={config}
                templates={templates}
                defaultBuiltinTemplateId={defaultBuiltinTemplateId}
                configPath={configPath}
                onUpdateConfig={handleUpdateGeneralConfig}
                onSaveModels={handleSaveModels}
                onSaveCustomTemplates={handleSaveCustomTemplates}
                onNotify={notify}
              />
            )}
          </>
        )}
      </main>

      {/* First-Run Onboarding */}
      {showOnboarding && (
        <OnboardingOverlay
          onCompleteWithModel={async (model) => {
            await persistConfig({
              ...config,
              models: [model],
              defaultModelId: model.id,
              onboardingCompleted: true,
            });
            setSelectedModelId(model.id);
            notify(`已接入 ${model.name}`);
          }}
          onSkip={async () => {
            await persistConfig({
              ...config,
              onboardingCompleted: true,
            });
          }}
          onNotify={notify}
        />
      )}

      {/* Glass Floating Toast */}
      {toast && (
        <div
          className={`fixed right-3 bottom-3 z-50 rounded-full border px-3 py-1 text-[11.5px] font-medium shadow-md backdrop-blur-xl ${
            toast.isError
              ? 'border-rose-500/30 bg-rose-600/90 text-white'
              : 'border-black/[0.08] bg-[#1D1D1F]/88 text-white dark:border-white/[0.15] dark:bg-white/90 dark:text-[#1D1D1F]'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

export default App;
