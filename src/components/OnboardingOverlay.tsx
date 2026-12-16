import { useState } from 'react';
import { PROVIDER_PRESETS, type ProviderPreset } from '../data/providerPresets';
import type { ModelConfig } from '../types';
import { EyeIcon, EyeOffIcon } from './Icons';

interface OnboardingOverlayProps {
  onCompleteWithModel: (model: ModelConfig) => Promise<void>;
  onSkip: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

const ONBOARDING_PRESETS = PROVIDER_PRESETS.filter((p) =>
  ['deepseek', 'openai', 'anthropic', 'gemini', 'ollama', 'custom'].includes(p.id),
);

export function OnboardingOverlay({
  onCompleteWithModel,
  onSkip,
  onNotify,
}: OnboardingOverlayProps) {
  const [preset, setPreset] = useState<ProviderPreset>(ONBOARDING_PRESETS[0]);
  const [baseUrl, setBaseUrl] = useState(ONBOARDING_PRESETS[0].baseUrl);
  const [modelId, setModelId] = useState(ONBOARDING_PRESETS[0].defaultModel);
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);

  const pickPreset = (next: ProviderPreset) => {
    setPreset(next);
    setBaseUrl(next.baseUrl);
    setModelId(next.defaultModel);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!baseUrl.trim() || !modelId.trim()) {
      onNotify('请填写 Base URL 和模型 ID', true);
      return;
    }
    if (preset.requiresKey && !apiKey.trim()) {
      onNotify('请填写 API Key，或点击左下角暂时跳过', true);
      return;
    }
    setSaving(true);
    try {
      await onCompleteWithModel({
        id: `model-${crypto.randomUUID().slice(0, 8)}`,
        name: preset.label,
        protocol: preset.protocol,
        baseUrl: baseUrl.trim(),
        apiKey: apiKey.trim(),
        model: modelId.trim(),
        enabled: true,
        temperature: 0.7,
        topP: null,
        maxTokens: null,
        timeoutSecs: 60,
        extraParams: null,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/20 p-4 backdrop-blur-md dark:bg-black/40">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="apple-glass-popover w-full max-w-[460px] rounded-2xl p-4"
      >
        <div className="mb-2.5 flex items-baseline justify-between gap-2">
          <div>
            <h2 className="text-[14px] font-semibold tracking-tight text-[#1D1D1F] dark:text-white">
              快速接入你的第一个模型
            </h2>
            <p className="mt-0.5 text-[11px] text-[#6E6E73] dark:text-[#A1A1A6]">
              仅需填写一次 API Key，后续可随时在右上角设置中添加或切换模型。
            </p>
          </div>
        </div>

        {/* Provider Chips */}
        <div className="mb-2.5 flex flex-wrap gap-1">
          {ONBOARDING_PRESETS.map((p) => {
            const active = preset.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => pickPreset(p)}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                  active
                    ? 'bg-[#0071E3] text-white dark:bg-[#0A84FF]'
                    : 'border border-black/[0.08] bg-white/50 text-[#1D1D1F] hover:bg-white/80 dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#E5E5EA]'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <div className="space-y-2">
          <div className="grid grid-cols-[1.2fr_1fr] gap-2">
            <div>
              <label className="mb-0.5 block text-[10.5px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                API Base URL
              </label>
              <input
                type="text"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                className="apple-glass-input w-full rounded-lg px-2.5 py-1 font-mono text-[11.5px] outline-none"
              />
            </div>
            <div>
              <label className="mb-0.5 block text-[10.5px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                模型 ID
              </label>
              <input
                type="text"
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
                placeholder="deepseek-chat"
                className="apple-glass-input w-full rounded-lg px-2.5 py-1 font-mono text-[11.5px] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-0.5 block text-[10.5px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
              API Key {preset.requiresKey ? '' : '（本地模型可留空）'}
            </label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={preset.requiresKey ? 'sk-...' : '可选'}
                className="apple-glass-input w-full rounded-lg py-1 pr-8 pl-2.5 font-mono text-[11.5px] outline-none"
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
        </div>

        <div className="mt-3.5 flex items-center justify-between">
          <button
            type="button"
            disabled={saving}
            onClick={() => void onSkip()}
            className="rounded-lg px-2 py-1 text-[11.5px] text-[#6E6E73] transition hover:bg-black/[0.05] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:bg-white/[0.08] dark:hover:text-white"
          >
            暂不配置，跳过
          </button>

          <button
            type="submit"
            disabled={saving}
            className="rounded-full bg-[#0071E3] px-4 py-1.5 text-[12px] font-medium text-white shadow-xs transition hover:bg-[#0077ED] disabled:opacity-50 dark:bg-[#0A84FF]"
          >
            {saving ? '保存中…' : '保存并开始'}
          </button>
        </div>
      </form>
    </div>
  );
}
