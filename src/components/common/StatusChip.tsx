import { STATUS_LABELS } from '../../data/i18n';
import type { AssistantStatus, LanguageCode } from '../../types/khetsaathi';

const STATUS_BADGE_STYLES: Record<AssistantStatus, string> = {
  idle: 'border-slate-300 bg-white text-slate-900',
  connecting: 'border-amber-500 bg-amber-100 text-amber-950',
  listening: 'border-green-300 bg-[#166534] text-white',
  speaking: 'border-orange-300 bg-[#EA580C] text-white',
  interrupted: 'border-red-300 bg-red-600 text-white',
  error: 'border-red-400 bg-red-100 text-red-950',
};

interface StatusChipProps {
  status: AssistantStatus;
  language: LanguageCode;
}

export function StatusChip({ status, language }: StatusChipProps) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2 rounded-full border-2 px-3.5 py-1.5 text-xs font-black uppercase tracking-wide shadow-xs sm:text-sm ${STATUS_BADGE_STYLES[status]}`}
    >
      <span
        className={`h-2.5 w-2.5 rounded-full ${
          status === 'listening'
            ? 'animate-pulse bg-green-300'
            : status === 'speaking'
              ? 'animate-pulse bg-white'
              : status === 'interrupted'
                ? 'bg-white'
                : 'bg-current'
        }`}
      />
      <span>{STATUS_LABELS[status][language]}</span>
    </span>
  );
}
