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
    id: 'builtin-deep-intent',
    name: '深度意图猜测',
    description: '强力猜透字面背后的真实目的与隐含需求，补全没说出口的关键细节与边界，同时保持自然易懂、不堆砌生僻术语。',
    systemPrompt:
      '你是一位非常懂人心、擅长把模糊想法变清晰的需求梳理助手。强力穿透用户简短、零散或口语化的表达，大胆猜透真实目的并补全隐含细节，用自然好懂的表达整理成清晰提示词。',
    userWrapper: '请帮我深度猜透下面这段话背后的真实目的和没说出口的关键细节，用自然好懂、不晦涩的表达整理成一份清晰的提示词：\n\n{{prompt}}',
    builtin: true,
  },
  {
    id: 'builtin-intent-polish',
    name: '意图梳理与专业润色',
    description: '理解真实意图，理顺表达逻辑，适度补全细节，并将口语化表达转化为准确的专业术语。',
    systemPrompt:
      '你是一位擅长语义提炼与逻辑重构的提示词编辑。推演真实意图，并将其改写为逻辑清晰、细节完整、措辞专业的高质量提示词。',
    userWrapper: '请理解意图并按逻辑梳理、润色以下提示词：\n\n{{prompt}}',
    builtin: true,
  },
  {
    id: 'builtin-general',
    name: '通用结构化优化',
    description: '补全角色定位、任务目标、边界约束与期望输出格式，适用于大多数日常与专业场景。',
    systemPrompt:
      '你是一位资深的提示词工程专家。将用户提供的原始提示词重构为结构清晰、指令明确的优质提示词。',
    userWrapper: '请优化以下提示词：\n\n{{prompt}}',
    builtin: true,
  },
  {
    id: 'builtin-coding',
    name: '编程与工程任务',
    description: '针对代码开发、排查与架构设计，强化输入输出契约、边界条件、错误处理与验证标准。',
    systemPrompt:
      '你是一位资深软件架构师兼提示词工程师。把用户的开发需求改写为严谨的工程级提示词。',
    userWrapper: '请将以下开发需求优化为工程级提示词：\n\n{{prompt}}',
    builtin: true,
  },
  {
    id: 'builtin-writing',
    name: '写作与深度分析',
    description: '针对文章撰写、汇报总结与调研分析，明确目标读者、文章结构、语气尺度与论据标准。',
    systemPrompt:
      '你是一位兼具内容编辑与逻辑分析背景的提示词专家。请优化用户的内容创作或分析类提示词。',
    userWrapper: '请优化以下写作/分析提示词：\n\n{{prompt}}',
    builtin: true,
  },
  {
    id: 'builtin-system-prompt',
    name: 'System Prompt 规范化',
    description: '将零散规则整理为规范的 System Prompt，适合配置 Agent、客服机器人或长期工作流助手。',
    systemPrompt:
      '你是一位 AI Agent 系统指令设计师。请将用户的原始想法改写为高稳定性的 System Prompt。',
    userWrapper: '请将以下需求规范化为 System Prompt：\n\n{{prompt}}',
    builtin: true,
  },
];

export const DEFAULT_BROWSER_TEMPLATE_ID = 'builtin-deep-intent';
export const DEFAULT_GLOBAL_SHORTCUT = 'Ctrl+Alt+P';

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

function defaultBrowserConfig(): AppConfig {
  return {
    version: 2,
    theme: 'system',
    fontSize: 'md',
    glassStyle: 'standard',
    alwaysOnTop: false,
    autoCopy: false,
    submitShortcut: 'ctrl_enter',
    defaultRenderMode: 'markdown',
    recordHistory: true,
    autoStart: false,
    autoStartMinimized: true,
    closeBehavior: 'exit',
    globalShortcut: DEFAULT_GLOBAL_SHORTCUT,
    windowWidth: null,
    windowHeight: null,
    onboardingCompleted: false,
    defaultModelId: null,
    defaultTemplateId: DEFAULT_BROWSER_TEMPLATE_ID,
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
    defaultBuiltinTemplateId: DEFAULT_BROWSER_TEMPLATE_ID,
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

export async function setAutoStartEnabled(
  enabled: boolean,
  minimized: boolean,
): Promise<boolean> {
  if (!isTauriRuntime()) {
    return enabled;
  }
  return invoke<boolean>('set_auto_start', { enabled, minimized });
}

export async function setGlobalShortcut(shortcut: string | null): Promise<string | null> {
  if (!isTauriRuntime()) {
    return shortcut;
  }
  return invoke<string | null>('set_global_shortcut', { shortcut });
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
