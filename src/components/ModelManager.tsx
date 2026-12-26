import { useEffect, useRef, useState } from 'react';
import { fetchRemoteModelList, testModelConnection } from '../api/tauri';
import { PROVIDER_PRESETS, type ProviderPreset } from '../data/providerPresets';
import type { ApiProtocol, ModelConfig, TestConnectionResult } from '../types';
import { EyeIcon, EyeOffIcon, PlusIcon, RefreshIcon, TrashIcon, ZapIcon } from './Icons';

interface ModelManagerProps {
  models: ModelConfig[];
  defaultModelId: string | null;
  onSaveModels: (models: ModelConfig[], defaultModelId: string | null) => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

function createEmptyModel(preset?: ProviderPreset): ModelConfig {
  return {
    id: `model-${crypto.randomUUID().slice(0, 8)}`,
    name: preset ? preset.label : '新模型配置',
    protocol: preset ? preset.protocol : 'openai',
    baseUrl: preset ? preset.baseUrl : 'https://api.openai.com/v1',
    apiKey: '',
    model: preset ? preset.defaultModel : '',
    enabled: true,
    temperature: 0.7,
    topP: null,
    maxTokens: null,
    timeoutSecs: 60,
    extraParams: null,
  };
}

function formatExtraJson(obj: Record<string, unknown> | null | undefined): string {
  return obj ? JSON.stringify(obj, null, 2) : '';
}

export function ModelManager({
  models,
  defaultModelId,
  onSaveModels,
  onNotify,
}: ModelManagerProps) {
  const [selectedId, setSelectedId] = useState<string>(models[0]?.id || '');
  const [draft, setDraft] = useState<ModelConfig | null>(() =>
    models.length === 0 ? createEmptyModel(PROVIDER_PRESETS[1]) : null,
  );
  const [extraJsonText, setExtraJsonText] = useState(() =>
    formatExtraJson(models[0]?.extraParams),
  );
  const [showKey, setShowKey] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const confirmTimerRef = useRef<number | null>(null);
  const [pendingSwitch, setPendingSwitch] = useState<{ label: string; run: () => void } | null>(
    null,
  );

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<TestConnectionResult | null>(null);

  const [fetchingModels, setFetchingModels] = useState(false);
  const [remoteModels, setRemoteModels] = useState<string[]>([]);
  const [modelFilter, setModelFilter] = useState('');

  useEffect(() => {
    return () => {
      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
      }
    };
  }, []);

  const clearDeleteConfirm = () => {
    setConfirmDeleteId(null);
    if (confirmTimerRef.current !== null) {
      window.clearTimeout(confirmTimerRef.current);
      confirmTimerRef.current = null;
    }
  };

  const activeModel = draft || models.find((m) => m.id === selectedId) || models[0] || null;
  const savedModel = activeModel ? models.find((m) => m.id === activeModel.id) || null : null;
  const isNewUnsaved = activeModel !== null && savedModel === null;
  const isExtraDirty = savedModel
    ? extraJsonText.trim() !== formatExtraJson(savedModel.extraParams).trim()
    : extraJsonText.trim() !== '';
  const isDirty =
    isNewUnsaved ||
    (draft !== null &&
      savedModel !== null &&
      JSON.stringify(draft) !== JSON.stringify(savedModel)) ||
    isExtraDirty;

  const runWithDirtyGuard = (label: string, action: () => void) => {
    if (isDirty) {
      setPendingSwitch({ label, run: action });
      return;
    }
    action();
  };

  const startEditing = (model: ModelConfig) => {
    if (activeModel?.id === model.id) return;
    runWithDirtyGuard(`切换到「${model.name}」`, () => {
      clearDeleteConfirm();
      setPendingSwitch(null);
      setSelectedId(model.id);
      setDraft({ ...model });
      setExtraJsonText(formatExtraJson(model.extraParams));
      setTestResult(null);
      setRemoteModels([]);
      setModelFilter('');
    });
  };

  const startFromPreset = (preset: ProviderPreset) => {
    runWithDirtyGuard('新建模型', () => {
      clearDeleteConfirm();
      setPendingSwitch(null);
      const fresh = createEmptyModel(preset);
      setSelectedId(fresh.id);
      setDraft(fresh);
      setExtraJsonText('');
      setTestResult(null);
      setRemoteModels([]);
      setModelFilter('');
    });
  };

  const buildValidatedDraft = (): ModelConfig | null => {
    if (!activeModel) return null;
    if (!activeModel.name.trim()) {
      onNotify('请填写配置名称', true);
      return null;
    }
    if (!activeModel.baseUrl.trim()) {
      onNotify('请填写 Base URL', true);
      return null;
    }
    if (!activeModel.model.trim()) {
      onNotify('请填写模型 ID（可点击「拉取」获取）', true);
      return null;
    }

    let parsedExtra: Record<string, unknown> | null = null;
    if (extraJsonText.trim()) {
      try {
        const parsed = JSON.parse(extraJsonText);
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
          onNotify('额外参数必须是 JSON 对象，例如 {"seed": 42}', true);
          return null;
        }
        parsedExtra = parsed as Record<string, unknown>;
      } catch {
        onNotify('额外参数 JSON 格式不合法', true);
        return null;
      }
    }

    return {
      ...activeModel,
      name: activeModel.name.trim(),
      baseUrl: activeModel.baseUrl.trim(),
      apiKey: activeModel.apiKey.trim(),
      model: activeModel.model.trim(),
      extraParams: parsedExtra,
    };
  };

  const handleSave = async () => {
    const validated = buildValidatedDraft();
    if (!validated) return;

    const exists = models.some((m) => m.id === validated.id);
    const nextModels = exists
      ? models.map((m) => (m.id === validated.id ? validated : m))
      : [...models, validated];
    const nextDefault = defaultModelId || validated.id;
    await onSaveModels(nextModels, nextDefault);
    clearDeleteConfirm();
    setPendingSwitch(null);
    setSelectedId(validated.id);
    setDraft(null);
    setExtraJsonText(formatExtraJson(validated.extraParams));
    onNotify('模型配置已保存');
  };

  const handleDeleteClick = (id: string) => {
    if (confirmDeleteId !== id) {
      clearDeleteConfirm();
      setConfirmDeleteId(id);
      confirmTimerRef.current = window.setTimeout(() => {
        setConfirmDeleteId(null);
        confirmTimerRef.current = null;
      }, 3000);
      return;
    }
    clearDeleteConfirm();
    void handleDelete(id);
  };

  const handleDelete = async (id: string) => {
    const nextModels = models.filter((m) => m.id !== id);
    const nextDefault = defaultModelId === id ? nextModels[0]?.id || null : defaultModelId;
    await onSaveModels(nextModels, nextDefault);
    setPendingSwitch(null);
    setDraft(null);
    setSelectedId(nextModels[0]?.id || '');
    setExtraJsonText(formatExtraJson(nextModels[0]?.extraParams));
    onNotify('模型已删除');
  };

  const handleToggleEnabled = async (model: ModelConfig) => {
    const nextModels = models.map((m) =>
      m.id === model.id ? { ...m, enabled: !m.enabled } : m,
    );
    await onSaveModels(nextModels, defaultModelId);
    if (draft?.id === model.id) {
      setDraft({ ...draft, enabled: !draft.enabled });
    }
  };

  const handleSetDefault = async (id: string) => {
    await onSaveModels(models, id);
    onNotify('已设为默认模型');
  };

  const handleTest = async () => {
    if (!activeModel) return;
    setTesting(true);
    setTestResult(null);
    try {
      const res = await testModelConnection(activeModel);
      setTestResult(res);
    } catch (err) {
      setTestResult({
        ok: false,
        latencyMs: 0,
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setTesting(false);
    }
  };

  const handleFetchModels = async () => {
    if (!activeModel) return;
    setFetchingModels(true);
    try {
      const list = await fetchRemoteModelList(
        activeModel.protocol,
        activeModel.baseUrl,
        activeModel.apiKey,
      );
      setRemoteModels(list);
      if (list.length === 0) {
        onNotify('接口返回了空的模型列表', true);
      } else {
        onNotify(`成功拉取 ${list.length} 个模型`);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), true);
    } finally {
      setFetchingModels(false);
    }
  };

  const filteredRemote = remoteModels.filter((m) =>
    m.toLowerCase().includes(modelFilter.toLowerCase()),
  );

  return (
    <div className="grid h-full min-h-0 grid-cols-[168px_1fr] divide-x divide-black/[0.06] dark:divide-white/[0.08]">
      {/* Left List */}
      <aside className="flex min-h-0 flex-col bg-black/[0.02] dark:bg-black/15">
        <div className="flex items-center justify-between border-b border-black/[0.06] px-3 py-2 dark:border-white/[0.08]">
          <span className="text-[11.5px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
            模型 · {models.length}
          </span>
          <button
            type="button"
            onClick={() => startFromPreset(PROVIDER_PRESETS[0])}
            className="inline-flex items-center gap-1 rounded-full bg-[#0071E3] px-2.5 py-0.5 text-[11px] font-medium text-white transition hover:bg-[#0077ED] dark:bg-[#0A84FF]"
          >
            <PlusIcon className="h-3 w-3" />
            添加
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-1.5">
          {models.length === 0 ? (
            <div className="px-2.5 py-6 text-center text-[11px] text-[#86868B]">
              尚未保存模型，请在右侧选择预设并保存。
            </div>
          ) : (
            models.map((m) => {
              const isSelected = activeModel?.id === m.id;
              const isDefault = defaultModelId === m.id;
              return (
                <div
                  key={m.id}
                  onClick={() => startEditing(m)}
                  className={`cursor-pointer rounded-lg px-2.5 py-2 transition ${
                    isSelected
                      ? 'bg-white/85 text-[#1D1D1F] shadow-2xs dark:bg-white/[0.14] dark:text-white'
                      : 'text-[#1D1D1F]/80 hover:bg-black/[0.04] dark:text-[#E5E5EA]/85 dark:hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-[12px] font-medium">{m.name}</span>
                    <div className="flex shrink-0 items-center gap-1">
                      {isDefault && (
                        <span className="rounded-full bg-[#0071E3]/12 px-1.5 py-0.5 text-[9.5px] font-medium text-[#0071E3] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]">
                          默认
                        </span>
                      )}
                      <span className="text-[9.5px] uppercase text-[#86868B]">{m.protocol}</span>
                    </div>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-1 text-[10.5px] text-[#86868B]">
                    <span className="truncate font-mono">{m.model}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleToggleEnabled(m);
                      }}
                      className={`shrink-0 rounded px-1 py-0.5 text-[9.5px] ${
                        m.enabled
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-[#86868B] line-through'
                      }`}
                    >
                      {m.enabled ? '启用' : '停用'}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Editor */}
      <section className="flex min-h-0 flex-col bg-white/35 dark:bg-white/[0.02]">
        {activeModel ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-black/[0.06] px-3.5 py-2 dark:border-white/[0.08]">
              <span className="text-[11.5px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                {models.some((m) => m.id === activeModel.id) ? '编辑模型' : '新建模型'}
              </span>
              <div className="flex items-center gap-1.5">
                {models.some((m) => m.id === activeModel.id) &&
                  defaultModelId !== activeModel.id && (
                    <button
                      type="button"
                      onClick={() => void handleSetDefault(activeModel.id)}
                      className="apple-glass-input rounded-md px-2 py-1 text-[11px] font-medium hover:bg-white dark:hover:bg-white/[0.14]"
                    >
                      设为默认
                    </button>
                  )}
                {models.some((m) => m.id === activeModel.id) && (
                  <button
                    type="button"
                    onClick={() => handleDeleteClick(activeModel.id)}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                      confirmDeleteId === activeModel.id
                        ? 'border-rose-600 bg-rose-600 text-white hover:bg-rose-700'
                        : 'border-rose-500/25 bg-rose-500/10 text-rose-600 hover:bg-rose-500/15 dark:text-rose-400'
                    }`}
                  >
                    <TrashIcon className="h-3 w-3" />
                    {confirmDeleteId === activeModel.id ? '确认删除?' : '删除'}
                  </button>
                )}
              </div>
            </div>

            {pendingSwitch && (
              <div className="flex items-center justify-between gap-2 border-b border-amber-500/25 bg-amber-500/12 px-3.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-200">
                <span className="truncate">
                  当前模型有未保存修改，确定放弃并{pendingSwitch.label}？
                </span>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPendingSwitch(null)}
                    className="rounded-md px-2 py-0.5 text-[10.5px] font-medium hover:bg-black/[0.06] dark:hover:bg-white/[0.1]"
                  >
                    继续编辑
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const run = pendingSwitch.run;
                      setPendingSwitch(null);
                      run();
                    }}
                    className="rounded-md bg-amber-600 px-2 py-0.5 text-[10.5px] font-medium text-white hover:bg-amber-700"
                  >
                    放弃修改
                  </button>
                </div>
              </div>
            )}

            <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3.5">
              {/* Quick Presets */}
              <div className="flex flex-wrap gap-1">
                {PROVIDER_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...activeModel,
                        name: preset.label,
                        protocol: preset.protocol,
                        baseUrl: preset.baseUrl,
                        model: preset.defaultModel || activeModel.model,
                      })
                    }
                    className="rounded-full border border-black/[0.08] bg-white/55 px-2 py-0.5 text-[10.5px] text-[#1D1D1F] transition hover:border-[#0071E3] hover:text-[#0071E3] dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#E5E5EA] dark:hover:border-[#0A84FF] dark:hover:text-[#0A84FF]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                    名称
                  </label>
                  <input
                    type="text"
                    value={activeModel.name}
                    onChange={(e) => setDraft({ ...activeModel, name: e.target.value })}
                    placeholder="DeepSeek"
                    className="apple-glass-input w-full rounded-lg px-2.5 py-1.5 text-[12.5px] outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                    协议
                  </label>
                  <select
                    value={activeModel.protocol}
                    onChange={(e) =>
                      setDraft({ ...activeModel, protocol: e.target.value as ApiProtocol })
                    }
                    className="apple-glass-input w-full rounded-lg px-2 py-1.5 text-[12px] outline-none"
                  >
                    <option value="openai" className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">OpenAI 兼容</option>
                    <option value="anthropic" className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">Anthropic Claude</option>
                    <option value="gemini" className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">Google Gemini</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                  API Base URL
                </label>
                <input
                  type="text"
                  value={activeModel.baseUrl}
                  onChange={(e) => setDraft({ ...activeModel, baseUrl: e.target.value })}
                  placeholder="https://api.openai.com/v1"
                  className="apple-glass-input w-full rounded-lg px-2.5 py-1.5 font-mono text-[11.5px] outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                  API Key（Ollama 等本地模型可留空）
                </label>
                <div className="relative">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={activeModel.apiKey}
                    onChange={(e) => setDraft({ ...activeModel, apiKey: e.target.value })}
                    placeholder="sk-..."
                    className="apple-glass-input w-full rounded-lg py-1.5 pr-8 pl-2.5 font-mono text-[11.5px] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    className="absolute inset-y-0 right-2 flex items-center text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white"
                  >
                    {showKey ? <EyeOffIcon /> : <EyeIcon />}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                  模型 ID
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={activeModel.model}
                    onChange={(e) => setDraft({ ...activeModel, model: e.target.value })}
                    placeholder="deepseek-chat / gpt-4o-mini"
                    className="apple-glass-input min-w-0 flex-1 rounded-lg px-2.5 py-1.5 font-mono text-[11.5px] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleFetchModels()}
                    disabled={fetchingModels}
                    className="apple-glass-input inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium hover:bg-white disabled:opacity-50 dark:hover:bg-white/[0.14]"
                  >
                    <RefreshIcon className={fetchingModels ? 'animate-spin' : ''} />
                    {fetchingModels ? '拉取中' : '拉取'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleTest()}
                    disabled={testing}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#0071E3]/25 bg-[#0071E3]/10 px-2.5 py-1 text-[11px] font-medium text-[#0071E3] hover:bg-[#0071E3]/15 disabled:opacity-50 dark:border-[#0A84FF]/30 dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]"
                  >
                    <ZapIcon />
                    {testing ? '测试中' : '测试'}
                  </button>
                </div>

                {testResult && (
                  <p
                    className={`mt-1.5 rounded-lg px-2.5 py-1 text-[11px] ${
                      testResult.ok
                        ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                        : 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {testResult.message}
                  </p>
                )}

                {remoteModels.length > 0 && (
                  <div className="apple-glass-surface mt-2 rounded-xl p-2">
                    <div className="mb-1 flex items-center gap-2">
                      <input
                        type="text"
                        value={modelFilter}
                        onChange={(e) => setModelFilter(e.target.value)}
                        placeholder={`筛选 ${remoteModels.length} 个模型…`}
                        className="apple-glass-input w-full rounded-md px-2 py-1 text-[11px] outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setRemoteModels([])}
                        className="shrink-0 text-[11px] text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white"
                      >
                        关闭
                      </button>
                    </div>
                    <div className="max-h-28 space-y-0.5 overflow-y-auto">
                      {filteredRemote.map((id) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            setDraft({ ...activeModel, model: id });
                            setRemoteModels([]);
                          }}
                          className="block w-full truncate rounded-md px-2 py-1 text-left font-mono text-[11px] hover:bg-[#0071E3]/12 hover:text-[#0071E3] dark:hover:bg-[#0A84FF]/20 dark:hover:text-[#0A84FF]"
                        >
                          {id}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Advanced Parameters */}
              <div className="apple-glass-surface rounded-xl">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="flex w-full items-center justify-between px-3 py-1.5 text-[11px] font-medium text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:text-white"
                >
                  <span>高级推理参数</span>
                  <span>{showAdvanced ? '收起' : '展开'}</span>
                </button>
                {showAdvanced && (
                  <div className="space-y-2 border-t border-black/[0.06] p-2.5 dark:border-white/[0.08]">
                    <div className="grid grid-cols-4 gap-2">
                      <div>
                        <label className="mb-0.5 block text-[10px] text-[#86868B]">Temperature</label>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          max="2"
                          value={activeModel.temperature ?? ''}
                          onChange={(e) =>
                            setDraft({
                              ...activeModel,
                              temperature: e.target.value === '' ? null : Number(e.target.value),
                            })
                          }
                          placeholder="默认"
                          className="apple-glass-input w-full rounded-md px-2 py-1 text-[11px] outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-0.5 block text-[10px] text-[#86868B]">Top P</label>
                        <input
                          type="number"
                          step="0.05"
                          min="0"
                          max="1"
                          value={activeModel.topP ?? ''}
                          onChange={(e) =>
                            setDraft({
                              ...activeModel,
                              topP: e.target.value === '' ? null : Number(e.target.value),
                            })
                          }
                          placeholder="默认"
                          className="apple-glass-input w-full rounded-md px-2 py-1 text-[11px] outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-0.5 block text-[10px] text-[#86868B]">Max Tokens</label>
                        <input
                          type="number"
                          min="1"
                          value={activeModel.maxTokens ?? ''}
                          onChange={(e) =>
                            setDraft({
                              ...activeModel,
                              maxTokens: e.target.value === '' ? null : Number(e.target.value),
                            })
                          }
                          placeholder="默认"
                          className="apple-glass-input w-full rounded-md px-2 py-1 text-[11px] outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-0.5 block text-[10px] text-[#86868B]">超时(秒)</label>
                        <input
                          type="number"
                          min="10"
                          max="600"
                          value={activeModel.timeoutSecs}
                          onChange={(e) =>
                            setDraft({
                              ...activeModel,
                              timeoutSecs: Math.max(10, Number(e.target.value) || 60),
                            })
                          }
                          className="apple-glass-input w-full rounded-md px-2 py-1 text-[11px] outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[10px] text-[#86868B]">
                        额外请求体 JSON（可选）
                      </label>
                      <textarea
                        rows={2}
                        value={extraJsonText}
                        onChange={(e) => setExtraJsonText(e.target.value)}
                        placeholder="{}"
                        className="apple-glass-input w-full rounded-md p-1.5 font-mono text-[11px] outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-black/[0.06] px-3.5 py-2 dark:border-white/[0.08]">
              <label className="inline-flex items-center gap-1.5 text-[11.5px] text-[#6E6E73] dark:text-[#A1A1A6]">
                <input
                  type="checkbox"
                  checked={activeModel.enabled}
                  onChange={(e) => setDraft({ ...activeModel, enabled: e.target.checked })}
                  className="rounded border-black/20 text-[#0071E3] focus:ring-[#0071E3]"
                />
                启用此模型
              </label>
              <button
                type="button"
                onClick={() => void handleSave()}
                className="rounded-full bg-[#0071E3] px-4 py-1 text-[11.5px] font-medium text-white hover:bg-[#0077ED] dark:bg-[#0A84FF]"
              >
                保存配置
              </button>
            </div>
          </>
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-[#86868B]">
            请选择或添加模型
          </div>
        )}
      </section>
    </div>
  );
}
