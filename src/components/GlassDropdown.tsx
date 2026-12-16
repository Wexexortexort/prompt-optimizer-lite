import { useEffect, useRef, useState } from 'react';
import { CheckIcon, ChevronDownIcon, PlusIcon } from './Icons';

export interface DropdownOption {
  id: string;
  label: string;
  sublabel?: string;
}

interface GlassDropdownProps {
  value: string;
  options: DropdownOption[];
  placeholder: string;
  disabled?: boolean;
  footerActionLabel?: string;
  onFooterAction?: () => void;
  onChange: (id: string) => void;
  className?: string;
}

export function GlassDropdown({
  value,
  options,
  placeholder,
  disabled = false,
  footerActionLabel,
  onFooterAction,
  onChange,
  className = '',
}: GlassDropdownProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.id === value) || null;

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={`relative min-w-0 ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className="apple-glass-input flex w-full items-center justify-between gap-1.5 rounded-lg px-2.5 py-1 text-left text-[12px] font-medium text-[#1D1D1F] outline-none disabled:opacity-50 dark:text-[#F5F5F7]"
      >
        <span className="min-w-0 truncate">
          {selected ? selected.label : <span className="text-[#86868B]">{placeholder}</span>}
        </span>
        <ChevronDownIcon
          className={`h-3 w-3 shrink-0 text-[#86868B] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="apple-glass-popover absolute top-full left-0 z-50 mt-1.5 w-full min-w-[196px] overflow-hidden rounded-xl p-1">
          <div className="max-h-36 space-y-0.5 overflow-y-auto">
            {options.length === 0 ? (
              <div className="px-2.5 py-2 text-[11px] text-[#86868B]">暂无可选项</div>
            ) : (
              options.map((opt) => {
                const isSelected = opt.id === value;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onChange(opt.id);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition ${
                      isSelected
                        ? 'bg-[#0071E3] text-white dark:bg-[#0A84FF]'
                        : 'text-[#1D1D1F] hover:bg-black/[0.06] dark:text-[#F5F5F7] dark:hover:bg-white/[0.1]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12px] font-medium">{opt.label}</div>
                      {opt.sublabel && (
                        <div
                          className={`truncate font-mono text-[10px] ${
                            isSelected ? 'text-white/80' : 'text-[#86868B]'
                          }`}
                        >
                          {opt.sublabel}
                        </div>
                      )}
                    </div>
                    {isSelected && <CheckIcon className="h-3 w-3 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>

          {footerActionLabel && onFooterAction && (
            <div className="mt-1 border-t border-black/[0.08] pt-1 dark:border-white/[0.1]">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onFooterAction();
                }}
                className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-[11.5px] font-medium text-[#0071E3] transition hover:bg-[#0071E3]/10 dark:text-[#0A84FF] dark:hover:bg-[#0A84FF]/15"
              >
                <PlusIcon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{footerActionLabel}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
