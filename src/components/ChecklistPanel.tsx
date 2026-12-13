import { useEffect, useRef } from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { CHECKLIST_LABELS, CHECKLIST_ORDER } from '../data/i18n';
import type { ChecklistItemKey, ChecklistItemState, LanguageCode } from '../types/khetsaathi';

interface ChecklistPanelProps {
  checklist: Record<ChecklistItemKey, ChecklistItemState>;
  language: LanguageCode;
  title: string;
  isSessionActive?: boolean;
}

export function ChecklistPanel({
  checklist,
  language,
  title,
  isSessionActive = false,
}: ChecklistPanelProps) {
  const completedCount = CHECKLIST_ORDER.filter((key) =>
    Boolean(checklist[key]?.value?.trim())
  ).length;

  const currentStepKey =
    CHECKLIST_ORDER.find((key) => !checklist[key]?.value?.trim()) ?? null;

  const itemRefs = useRef<Partial<Record<ChecklistItemKey, HTMLLIElement | null>>>({});
  const lastScrolledStepRef = useRef<ChecklistItemKey | null>(null);

  useEffect(() => {
    if (!isSessionActive || !currentStepKey) {
      lastScrolledStepRef.current = null;
      return;
    }
    if (lastScrolledStepRef.current === currentStepKey) {
      return;
    }
    lastScrolledStepRef.current = currentStepKey;

    const targetEl = itemRefs.current[currentStepKey];
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [currentStepKey, isSessionActive]);

  return (
    <section
      aria-label={title}
      className="rounded-2xl border-2 border-[#14532D]/25 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold text-[#14532D] sm:text-xl">{title}</h2>
        <span className="rounded-full bg-[#14532D] px-3.5 py-1 text-sm font-extrabold text-white">
          {completedCount} / {CHECKLIST_ORDER.length}
        </span>
      </div>

      {/* Progress Bar */}
      <div className="mb-4 h-3 w-full overflow-hidden rounded-full bg-orange-100">
        <div
          className="h-full rounded-full bg-[#EA580C] transition-all duration-300"
          style={{ width: `${Math.round((completedCount / CHECKLIST_ORDER.length) * 100)}%` }}
        />
      </div>

      {/* Single-column on mobile/narrow tablet, clean 2-column grid on laptop/wide tablet */}
      <ol className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
        {CHECKLIST_ORDER.map((key, index) => {
          const item = checklist[key];
          const label = CHECKLIST_LABELS[key][language];
          const hasValue = Boolean(item?.value?.trim());
          const isCurrent = isSessionActive && key === currentStepKey;

          return (
            <li
              key={key}
              ref={(el) => {
                itemRefs.current[key] = el;
              }}
              className={`flex items-start gap-3 rounded-xl border-2 p-3 transition-all ${
                hasValue
                  ? 'border-[#14532D] bg-green-50/75'
                  : isCurrent
                    ? 'border-[#EA580C] bg-orange-50/80 ring-2 ring-orange-300'
                    : 'border-slate-200 bg-[#FFFDF9]'
              }`}
            >
              <div className="mt-0.5 shrink-0">
                {hasValue ? (
                  <CheckCircle2 className="h-6 w-6 text-[#14532D]" />
                ) : (
                  <Circle
                    className={`h-6 w-6 ${
                      isCurrent ? 'text-[#EA580C]' : 'text-slate-400'
                    }`}
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-bold text-[#111827]">
                    {index + 1}. {label.title}
                  </span>
                  {item?.verified && hasValue ? (
                    <span className="shrink-0 rounded-md bg-[#14532D] px-2 py-0.5 text-xs font-bold text-white">
                      Verified
                    </span>
                  ) : isCurrent ? (
                    <span className="shrink-0 rounded-md bg-[#EA580C] px-2 py-0.5 text-xs font-bold text-white">
                      Asking
                    </span>
                  ) : null}
                </div>
                {hasValue ? (
                  <p className="mt-0.5 break-words text-base font-extrabold text-[#14532D]">
                    {item.value}
                  </p>
                ) : (
                  <p className="mt-0.5 text-sm font-medium text-slate-600">
                    {label.hint}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
