export type ApiProtocol = 'openai' | 'anthropic' | 'gemini';

export type ThemeMode = 'system' | 'light' | 'dark';

export type FontSizeMode = 'sm' | 'md' | 'lg' | 'xl';

export type GlassStyle = 'clear' | 'standard' | 'soft';

export type SubmitShortcut = 'ctrl_enter' | 'enter';

export type RenderMode = 'markdown' | 'raw';

export type CloseBehavior = 'tray' | 'exit';

export interface HistoryEntry {
  id: string;
  createdAt: number;
  modelName: string;
  modelId: string;
  templateName: string;
  templateId: string;
  rawPrompt: string;
  optimizedPrompt: string;
  iterationInstruction?: string | null;
}

export interface ModelConfig {
  id: string;
  name: string;
  protocol: ApiProtocol;
  baseUrl: string;
  apiKey: string;
  model: string;
  enabled: boolean;
  temperature: number | null;
  topP: number | null;
  maxTokens: number | null;
  timeoutSecs: number;
  extraParams: Record<string, unknown> | null;
}

export interface PromptTemplate {
  id: string;
  name: string;
  description: string;
  systemPrompt: string;
  userWrapper: string;
  builtin: boolean;
}

export interface AppConfig {
  version: number;
  theme: ThemeMode;
  fontSize: FontSizeMode;
  glassStyle: GlassStyle;
  alwaysOnTop: boolean;
  autoCopy: boolean;
  submitShortcut: SubmitShortcut;
  defaultRenderMode: RenderMode;
  recordHistory: boolean;
  autoStart: boolean;
  autoStartMinimized: boolean;
  closeBehavior: CloseBehavior;
  globalShortcut: string | null;
  windowWidth?: number | null;
  windowHeight?: number | null;
  onboardingCompleted: boolean;
  defaultModelId: string | null;
  defaultTemplateId: string | null;
  models: ModelConfig[];
  customTemplates: PromptTemplate[];
}

export interface AppStatePayload {
  config: AppConfig;
  templates: PromptTemplate[];
  defaultBuiltinTemplateId: string;
  configPath: string;
}

export interface OptimizeRequest {
  requestId: string;
  model: ModelConfig;
  systemPrompt: string;
  userWrapper: string;
  rawPrompt: string;
  currentOutput?: string;
  iterationInstruction?: string;
}

export interface StreamEventPayload {
  requestId: string;
  kind: 'delta' | 'reasoning' | 'done' | 'error';
  text?: string;
  error?: string;
  cancelled?: boolean;
  elapsedMs?: number;
}

export interface TestConnectionResult {
  ok: boolean;
  latencyMs: number;
  message: string;
}

export interface UpdateCheckResult {
  currentVersion: string;
  latestVersion: string | null;
  hasUpdate: boolean;
  releaseUrl: string;
  releaseNotes: string | null;
  message: string;
}
