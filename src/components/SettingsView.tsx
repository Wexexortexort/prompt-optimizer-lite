import type { AppConfig, ModelConfig, PromptTemplate } from '../types';
import { GeneralSettings } from './GeneralSettings';
import { ArrowLeftIcon } from './Icons';
import { ModelManager } from './ModelManager';
import { TemplateManager } from './TemplateManager';

export type SettingsSection = 'general' | 'models' | 'templates';

interface SettingsViewProps {
  section: SettingsSection;
  onChangeSection: (section: SettingsSection) => void;
  onBackToOptimize: () => void;
  config: AppConfig;
  templates: PromptTemplate[];
  configPath: string;
  onUpdateConfig: (partial: Partial<AppConfig>) => Promise<void>;
  onSaveModels: (models: ModelConfig[], defaultModelId: string | null) => Promise<void>;
  onSaveCustomTemplates: (customTemplates: PromptTemplate[], defaultTemplateId: string | null) => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

const SECTIONS: { key: SettingsSection; label: string }[] = [
  { key: 'general', label: '通用设置' },
  { key: 'models', label: '模型管理' },
  { key: 'templates', label: '模板管理' },
];

export function SettingsView({
  section,
  onChangeSection,
  onBackToOptimize,
  config,
  templates,
  configPath,
  onUpdateConfig,
  onSaveModels,
  onSaveCustomTemplates,
  onNotify,
}: SettingsViewProps) {
  return (
    <div className="grid h-full min-h-0 grid-cols-[118px_1fr] divide-x divide-black/[0.06] dark:divide-white/[0.08]">
      <aside className="apple-glass-pane flex min-h-0 flex-col justify-between p-2">
        <div className="space-y-0.5">
          {SECTIONS.map((item) => {
            const active = section === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onChangeSection(item.key)}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[12px] font-medium transition ${
                  active
                    ? 'bg-[#0071E3] text-white shadow-2xs dark:bg-[#0A84FF]'
                    : 'text-[#1D1D1F]/80 hover:bg-black/[0.05] dark:text-[#E5E5EA]/85 dark:hover:bg-white/[0.08]'
                }`}
              >
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onBackToOptimize}
          className="apple-glass-input inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11.5px] font-medium text-[#1D1D1F] hover:bg-white dark:text-[#F5F5F7] dark:hover:bg-white/[0.14]"
        >
          <ArrowLeftIcon className="h-3 w-3" />
          返回优化
        </button>
      </aside>

      <section className="apple-glass-pane-alt min-h-0 overflow-hidden">
        {section === 'general' ? (
          <GeneralSettings
            config={config}
            configPath={configPath}
            onUpdateConfig={onUpdateConfig}
          />
        ) : section === 'models' ? (
          <ModelManager
            models={config.models}
            defaultModelId={config.defaultModelId}
            onSaveModels={onSaveModels}
            onNotify={onNotify}
          />
        ) : (
          <TemplateManager
            templates={templates}
            defaultTemplateId={config.defaultTemplateId}
            onSaveCustomTemplates={onSaveCustomTemplates}
            onNotify={onNotify}
          />
        )}
      </section>
    </div>
  );
}
