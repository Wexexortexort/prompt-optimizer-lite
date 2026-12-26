import { useEffect, useRef, useState } from 'react';
import type { PromptTemplate } from '../types';
import { CopyIcon, PlusIcon, TrashIcon } from './Icons';

interface TemplateManagerProps {
  templates: PromptTemplate[];
  defaultTemplateId: string | null;
  defaultBuiltinTemplateId: string;
  onSaveCustomTemplates: (customTemplates: PromptTemplate[], defaultTemplateId: string | null) => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function TemplateManager({
  templates,
  defaultTemplateId,
  defaultBuiltinTemplateId,
  onSaveCustomTemplates,
  onNotify,
}: TemplateManagerProps) {
  const [selectedId, setSelectedId] = useState<string>(templates[0]?.id || '');
  const [draft, setDraft] = useState<PromptTemplate | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const confirmTimerRef = useRef<number | null>(null);
  const [pendingAction, setPendingAction] = useState<{ label: string; run: () => void } | null>(
    null,
  );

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

  const selected = templates.find((t) => t.id === selectedId) || templates[0] || null;
  const activeForm = draft || selected;
  const isUnsavedNew = draft !== null && !templates.some((t) => t.id === draft.id);
  const savedTemplate = activeForm ? templates.find((t) => t.id === activeForm.id) || null : null;
  const isDirty =
    draft !== null &&
    (isUnsavedNew ||
      (savedTemplate !== null && JSON.stringify(draft) !== JSON.stringify(savedTemplate)));

  const displayedTemplates = isUnsavedNew && draft ? [...templates, draft] : templates;

  const runWithDirtyGuard = (label: string, action: () => void) => {
    if (isDirty) {
      setPendingAction({ label, run: action });
      return;
    }
    action();
  };

  const selectTemplate = (tpl: PromptTemplate) => {
    if (activeForm?.id === tpl.id) return;
    runWithDirtyGuard(`切换到「${tpl.name}」`, () => {
      clearDeleteConfirm();
      setPendingAction(null);
      setSelectedId(tpl.id);
      setDraft(null);
    });
  };

  const handleCreateNew = () => {
    runWithDirtyGuard('新建模板', () => {
      clearDeleteConfirm();
      setPendingAction(null);
      const fresh: PromptTemplate = {
        id: `custom-${crypto.randomUUID().slice(0, 8)}`,
        name: '新自定义模板',
        description: '',
        systemPrompt:
          '你是一位提示词工程专家。请优化用户提供的提示词，使其结构清晰、目标明确，直接输出优化结果。',
        userWrapper: '请优化以下提示词：\n\n{{prompt}}',
        builtin: false,
      };
      setSelectedId(fresh.id);
      setDraft(fresh);
    });
  };

  const handleDuplicate = (tpl: PromptTemplate) => {
    runWithDirtyGuard('复制微调模板', () => {
      clearDeleteConfirm();
      setPendingAction(null);
      const copy: PromptTemplate = {
        ...tpl,
        id: `custom-${crypto.randomUUID().slice(0, 8)}`,
        name: `${tpl.name} (副本)`,
        builtin: false,
      };
      setSelectedId(copy.id);
      setDraft(copy);
    });
  };

  const handleSave = async () => {
    if (!activeForm || activeForm.builtin) return;
    if (!activeForm.name.trim()) {
      onNotify('模板名称不能为空', true);
      return;
    }
    if (!activeForm.systemPrompt.trim()) {
      onNotify('系统优化指令不能为空', true);
      return;
    }

    const existingCustom = templates.filter((t) => !t.builtin);
    const exists = existingCustom.some((t) => t.id === activeForm.id);
    const nextCustom = exists
      ? existingCustom.map((t) => (t.id === activeForm.id ? { ...activeForm, builtin: false } : t))
      : [...existingCustom, { ...activeForm, builtin: false }];

    await onSaveCustomTemplates(nextCustom, defaultTemplateId);
    clearDeleteConfirm();
    setPendingAction(null);
    setSelectedId(activeForm.id);
    setDraft(null);
    onNotify('模板已保存');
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
    const existingCustom = templates.filter((t) => !t.builtin);
    const nextCustom = existingCustom.filter((t) => t.id !== id);
    const nextDefault = defaultTemplateId === id ? defaultBuiltinTemplateId : defaultTemplateId;
    await onSaveCustomTemplates(nextCustom, nextDefault);
    setPendingAction(null);
    setDraft(null);
    setSelectedId(nextDefault || templates[0]?.id || '');
    onNotify('已删除自定义模板');
  };

  const handleSetDefault = async (id: string) => {
    const existingCustom = templates.filter((t) => !t.builtin);
    await onSaveCustomTemplates(existingCustom, id);
    onNotify('已设为默认优化模板');
  };

  return (
    <div className="grid h-full min-h-0 grid-cols-[164px_1fr] divide-x divide-black/[0.06] dark:divide-white/[0.08]">
      {/* Left List */}
      <aside className="flex min-h-0 flex-col bg-black/[0.02] dark:bg-black/15">
        <div className="flex items-center justify-between border-b border-black/[0.06] px-3 py-2 dark:border-white/[0.08]">
          <span className="text-[11.5px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
            模板 · {templates.length}
          </span>
          <button
            type="button"
            onClick={handleCreateNew}
            className="inline-flex items-center gap-1 rounded-full bg-[#0071E3] px-2.5 py-0.5 text-[11px] font-medium text-white transition hover:bg-[#0077ED] dark:bg-[#0A84FF]"
          >
            <PlusIcon className="h-3 w-3" />
            新建
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-1.5">
          {displayedTemplates.map((tpl) => {
            const isSelected = activeForm?.id === tpl.id;
            const isDefault = defaultTemplateId === tpl.id;
            const isUnsaved = !templates.some((t) => t.id === tpl.id);
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => selectTemplate(tpl)}
                className={`w-full rounded-lg px-2.5 py-2 text-left transition ${
                  isSelected
                    ? 'bg-white/85 text-[#1D1D1F] shadow-2xs dark:bg-white/[0.14] dark:text-white'
                    : 'text-[#1D1D1F]/80 hover:bg-black/[0.04] dark:text-[#E5E5EA]/85 dark:hover:bg-white/[0.06]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-[12px] font-medium">{tpl.name}</span>
                  {isUnsaved ? (
                    <span className="shrink-0 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[9.5px] font-medium text-amber-700 dark:text-amber-300">
                      未保存
                    </span>
                  ) : isDefault ? (
                    <span className="shrink-0 rounded-full bg-[#0071E3]/12 px-1.5 py-0.5 text-[9.5px] font-medium text-[#0071E3] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]">
                      默认
                    </span>
                  ) : null}
                </div>
                <div className="mt-0.5 flex items-center justify-between gap-1 text-[10.5px] text-[#86868B]">
                  <span className="truncate">{tpl.description || '自定义模板'}</span>
                  <span className="shrink-0">{tpl.builtin ? '内置' : '自建'}</span>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right Detail */}
      <section className="flex min-h-0 flex-col bg-white/35 dark:bg-white/[0.02]">
        {activeForm ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-black/[0.06] px-3.5 py-2 dark:border-white/[0.08]">
              <span className="text-[11.5px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                {activeForm.builtin ? '内置模板（只读）' : '自定义模板'}
              </span>
              <div className="flex items-center gap-1.5">
                {templates.some((t) => t.id === activeForm.id) &&
                  defaultTemplateId !== activeForm.id && (
                    <button
                      type="button"
                      onClick={() => void handleSetDefault(activeForm.id)}
                      className="apple-glass-input rounded-md px-2 py-1 text-[11px] font-medium hover:bg-white dark:hover:bg-white/[0.14]"
                    >
                      设为默认
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => handleDuplicate(activeForm)}
                  className="apple-glass-input inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium hover:bg-white dark:hover:bg-white/[0.14]"
                >
                  <CopyIcon className="h-3 w-3" />
                  复制微调
                </button>
                {!activeForm.builtin && templates.some((t) => t.id === activeForm.id) && (
                  <button
                    type="button"
                    onClick={() => handleDeleteClick(activeForm.id)}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                      confirmDeleteId === activeForm.id
                        ? 'border-rose-600 bg-rose-600 text-white hover:bg-rose-700'
                        : 'border-rose-500/25 bg-rose-500/10 text-rose-600 hover:bg-rose-500/15 dark:text-rose-400'
                    }`}
                  >
                    <TrashIcon className="h-3 w-3" />
                    {confirmDeleteId === activeForm.id ? '确认删除?' : '删除'}
                  </button>
                )}
              </div>
            </div>

            {pendingAction && (
              <div className="flex items-center justify-between gap-2 border-b border-amber-500/25 bg-amber-500/12 px-3.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-200">
                <span className="truncate">
                  当前模板有未保存修改，确定放弃并{pendingAction.label}？
                </span>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPendingAction(null)}
                    className="rounded-md px-2 py-0.5 text-[10.5px] font-medium hover:bg-black/[0.06] dark:hover:bg-white/[0.1]"
                  >
                    继续编辑
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const run = pendingAction.run;
                      setPendingAction(null);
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
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                    模板名称
                  </label>
                  <input
                    type="text"
                    value={activeForm.name}
                    readOnly={activeForm.builtin}
                    onChange={(e) => setDraft({ ...activeForm, name: e.target.value })}
                    className="apple-glass-input w-full rounded-lg px-2.5 py-1.5 text-[12.5px] outline-none read-only:opacity-75"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                    简短描述
                  </label>
                  <input
                    type="text"
                    value={activeForm.description}
                    readOnly={activeForm.builtin}
                    onChange={(e) => setDraft({ ...activeForm, description: e.target.value })}
                    className="apple-glass-input w-full rounded-lg px-2.5 py-1.5 text-[12.5px] outline-none read-only:opacity-75"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                  系统优化指令 (System Prompt)
                </label>
                <textarea
                  rows={7}
                  value={activeForm.systemPrompt}
                  readOnly={activeForm.builtin}
                  onChange={(e) => setDraft({ ...activeForm, systemPrompt: e.target.value })}
                  className="apple-glass-input w-full resize-y rounded-lg p-2.5 font-mono text-[11.5px] leading-relaxed outline-none read-only:opacity-80"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                  用户输入模板（使用 <code className="font-mono">{'{{prompt}}'}</code> 占位）
                </label>
                <textarea
                  rows={2}
                  value={activeForm.userWrapper}
                  readOnly={activeForm.builtin}
                  onChange={(e) => setDraft({ ...activeForm, userWrapper: e.target.value })}
                  className="apple-glass-input w-full resize-y rounded-lg p-2.5 font-mono text-[11.5px] leading-relaxed outline-none read-only:opacity-80"
                />
              </div>
            </div>

            {!activeForm.builtin && (
              <div className="flex justify-end border-t border-black/[0.06] px-3.5 py-2 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  className="rounded-full bg-[#0071E3] px-4 py-1 text-[11.5px] font-medium text-white hover:bg-[#0077ED] dark:bg-[#0A84FF]"
                >
                  保存模板
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-[#86868B]">
            请选择或新建模板
          </div>
        )}
      </section>
    </div>
  );
}
