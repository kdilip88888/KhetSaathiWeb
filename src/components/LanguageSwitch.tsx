import { LANGUAGE_OPTIONS } from '../data/i18n';
import type { LanguageCode } from '../types/khetsaathi';

interface LanguageSwitchProps {
  language: LanguageCode;
  onChange: (lang: LanguageCode) => void;
  compact?: boolean;
}

export function LanguageSwitch({ language, onChange, compact = false }: LanguageSwitchProps) {
  return (
    <div
      role="group"
      aria-label="Language switch"
      className="grid grid-cols-3 gap-2"
    >
      {LANGUAGE_OPTIONS.map((opt) => {
        const isActive = opt.code === language;
        return (
          <button
            key={opt.code}
            type="button"
            onClick={() => onChange(opt.code)}
            aria-pressed={isActive}
            className={`min-h-[48px] rounded-xl border-2 px-3 py-2 font-bold transition-colors focus:outline-none focus:ring-4 focus:ring-orange-300 ${
              compact ? 'text-sm' : 'text-base'
            } ${
              isActive
                ? 'border-[#C2410C] bg-[#EA580C] text-white shadow-sm'
                : 'border-[#14532D]/30 bg-white text-[#14532D] hover:border-[#EA580C] hover:bg-orange-50'
            }`}
          >
            <span className="block leading-tight">{opt.label}</span>
            {opt.nativeLabel !== opt.label && (
              <span
                className={`block text-xs font-semibold ${
                  isActive ? 'text-orange-100' : 'text-slate-600'
                }`}
              >
                {opt.nativeLabel}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
