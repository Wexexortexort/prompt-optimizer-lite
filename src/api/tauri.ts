import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import type {
  ApiProtocol,
  AppConfig,
  AppStatePayload,
  CloseBehavior,
  HistoryEntry,
  ModelConfig,
  OptimizeRequest,
  PromptTemplate,
  StreamEventPayload,
  TestConnectionResult,
  ThemeMode,
  UpdateCheckResult,
} from '../types';

const BROWSER_STORAGE_KEY = 'prompt-optimizer-lite:browser-preview-config';
const BROWSER_HISTORY_KEY = 'prompt-optimizer-lite:browser-preview-history';

const FALLBACK_BUILTIN_TEMPLATES: PromptTemplate[] = [
  {
    id: 'builtin-intent-polish',
    name: '意图梳理与专业润色',
    description: '理解真实意图，理顺表达逻辑，适度补全细节，并将口语化表达转化为准确的专业术语。',
    systemPrompt:
      '你是一位擅长语义提炼与逻辑重构的提示词编辑。你的任务是根据用户提供的口语化或零散表达，推演其真实意图，并将其改写为逻辑清晰、细节完整、措辞专业的高质量提示词。直接输出改写后的最终提示词正文。',
    userWrapper: '请理解意图并按逻辑梳理、润色以下提示词：\n\n{{prompt}}',
    builtin: true,
  },
  {
    id: 'builtin-general',
    name: '通用结构化优化',
    description: '补全角色定位、任务目标、边界约束与期望输出格式，适用于大多数日常与专业场景。',
    systemPrompt:
      '你是一位资深的提示词工程专家。你的唯一任务是将用户提供的原始提示词重构为结构清晰、指令明确、可直接投入使用的优质提示词。直接输出优化后的完整提示词正文，不要输出开场白或解释。',
    userWrapper: '请优化以下提示词：\n\n{{prompt}}',
    builtin: true,
  },
  {
    id: 'builtin-concise',
    name: '精简提纯',
    description: '剔除冗余修饰与重复表达，用高信息密度指令保留全部核心约束。',
    systemPrompt:
      '你是一位擅长极简表达的提示词编辑。请压缩并提纯用户提供的提示词，保留全部核心约束，直接输出精简后的正文。',
    userWrapper: '请精简提纯以下提示词：\n\n{{prompt}}',
    builtin: true,
  },
];

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

function defaultBrowserConfig(): AppConfig {
  return {
    version: 1,
    theme: 'system',
    fontSize: 'md',
    glassStyle: 'standard',
    alwaysOnTop: false,
    autoCopy: false,
    submitShortcut: 'ctrl_enter',
    defaultRenderMode: 'markdown',
    recordHistory: true,
    autoStart: false,
    closeBehavior: 'exit',
    onboardingCompleted: false,
    defaultModelId: null,
    defaultTemplateId: 'builtin-intent-polish',
    models: [],
    customTemplates: [],
  };
}

function normalizeConfig(raw: Partial<AppConfig>): AppConfig {
  return {
    ...defaultBrowserConfig(),
    ...raw,
  };
}

function readBrowserPayload(): AppStatePayload {
  let config = defaultBrowserConfig();
  try {
    const raw = localStorage.getItem(BROWSER_STORAGE_KEY);
    if (raw) {
      config = normalizeConfig(JSON.parse(raw) as Partial<AppConfig>);
    }
  } catch {
    // ignore corrupted preview storage
  }
  const templates = [
    ...FALLBACK_BUILTIN_TEMPLATES,
    ...(config.customTemplates || []).map((t) => ({ ...t, builtin: false })),
  ];
  return {
    config,
    templates,
    configPath: 'browser-preview://localStorage',
  };
}

export async function loadAppState(): Promise<AppStatePayload> {
  if (!isTauriRuntime()) {
    return readBrowserPayload();
  }
  const res = await invoke<AppStatePayload>('load_app_state');
  return {
    ...res,
    config: normalizeConfig(res.config),
  };
}

export async function saveAppConfig(config: AppConfig): Promise<AppStatePayload> {
  if (!isTauriRuntime()) {
    localStorage.setItem(BROWSER_STORAGE_KEY, JSON.stringify(config));
    return readBrowserPayload();
  }
  const res = await invoke<AppStatePayload>('save_config', { config });
  return {
    ...res,
    config: normalizeConfig(res.config),
  };
}

export async function syncWindowTheme(theme: ThemeMode): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await invoke<void>('set_window_theme', { theme });
  } catch {
    // ignore if window theme API unavailable
  }
}

export async function syncWindowAlwaysOnTop(alwaysOnTop: boolean): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await invoke<void>('set_window_always_on_top', { alwaysOnTop });
  } catch {
    // ignore if unavailable
  }
}

export async function setAutoStartEnabled(enabled: boolean): Promise<boolean> {
  if (!isTauriRuntime()) {
    return enabled;
  }
  return invoke<boolean>('set_auto_start', { enabled });
}

export async function setCloseBehaviorMode(behavior: CloseBehavior): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke<void>('set_close_behavior', { behavior });
}

function readBrowserHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(BROWSER_HISTORY_KEY);
    return raw ? (JSON.parse(raw) as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export async function loadHistory(): Promise<HistoryEntry[]> {
  if (!isTauriRuntime()) {
    return readBrowserHistory();
  }
  return invoke<HistoryEntry[]>('load_history');
}

export async function addHistoryEntry(entry: HistoryEntry): Promise<HistoryEntry[]> {
  if (!isTauriRuntime()) {
    const next = [entry, ...readBrowserHistory().filter((e) => e.id !== entry.id)].slice(0, 100);
    localStorage.setItem(BROWSER_HISTORY_KEY, JSON.stringify(next));
    return next;
  }
  return invoke<HistoryEntry[]>('add_history_entry', { entry });
}

export async function deleteHistoryEntry(id: string): Promise<HistoryEntry[]> {
  if (!isTauriRuntime()) {
    const next = readBrowserHistory().filter((e) => e.id !== id);
    localStorage.setItem(BROWSER_HISTORY_KEY, JSON.stringify(next));
    return next;
  }
  return invoke<HistoryEntry[]>('delete_history_entry', { id });
}

export async function clearHistoryEntries(): Promise<void> {
  if (!isTauriRuntime()) {
    localStorage.removeItem(BROWSER_HISTORY_KEY);
    return;
  }
  return invoke<void>('clear_history');
}

export async function minimizeWindow(): Promise<void> {
  if (!isTauriRuntime()) return;
  await getCurrentWindow().minimize();
}

export async function toggleMaximizeWindow(): Promise<void> {
  if (!isTauriRuntime()) return;
  await getCurrentWindow().toggleMaximize();
}

export async function closeWindow(): Promise<void> {
  if (!isTauriRuntime()) return;
  await getCurrentWindow().close();
}

export async function getAppVersion(): Promise<string> {
  if (!isTauriRuntime()) {
    return '0.1.0';
  }
  return invoke<string>('get_app_version');
}

export async function checkForUpdates(): Promise<UpdateCheckResult> {
  if (!isTauriRuntime()) {
    return {
      currentVersion: '0.1.0',
      latestVersion: null,
      hasUpdate: false,
      releaseUrl: 'https://github.com/Wexexortexort/prompt-optimizer-lite/releases',
      releaseNotes: null,
      message: '浏览器预览模式请在桌面端检查更新',
    };
  }
  return invoke<UpdateCheckResult>('check_for_updates');
}

export async function openExternalUrl(url: string): Promise<void> {
  if (!isTauriRuntime()) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  return invoke<void>('open_external_url', { url });
}

export async function startOptimizeStream(request: OptimizeRequest): Promise<void> {
  if (!isTauriRuntime()) {
    throw new Error('当前处于浏览器预览模式，请通过 Tauri 桌面端发起无跨域模型请求。');
  }
  return invoke<void>('optimize_prompt_stream', { request });
}

export async function cancelOptimizeStream(requestId: string): Promise<boolean> {
  if (!isTauriRuntime()) {
    return false;
  }
  return invoke<boolean>('cancel_stream', { requestId });
}

export async function testModelConnection(model: ModelConfig): Promise<TestConnectionResult> {
  if (!isTauriRuntime()) {
    return { ok: false, latencyMs: 0, message: '浏览器预览模式不支持 Rust 原生连接测试。' };
  }
  return invoke<TestConnectionResult>('test_model_connection', { model });
}

export async function fetchRemoteModelList(
  protocol: ApiProtocol,
  baseUrl: string,
  apiKey: string,
): Promise<string[]> {
  if (!isTauriRuntime()) {
    throw new Error('浏览器预览模式不支持远程模型列表拉取。');
  }
  return invoke<string[]>('fetch_model_list', { protocol, baseUrl, apiKey });
}

export async function listenStreamEvents(
  handler: (payload: StreamEventPayload) => void,
): Promise<UnlistenFn> {
  if (!isTauriRuntime()) {
    return () => {};
  }
  return listen<StreamEventPayload>('llm-stream', (event) => handler(event.payload));
}
