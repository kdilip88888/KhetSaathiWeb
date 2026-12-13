import { Volume2 } from 'lucide-react';
import { UI_COPY } from '../../data/i18n';
import type { LanguageCode } from '../../types/khetsaathi';

interface ActivePromptCardProps {
  language: LanguageCode;
  activePrompt: string;
  userTranscript: string;
}

export function ActivePromptCard({
  language,
  activePrompt,
  userTranscript,
}: ActivePromptCardProps) {
  const copy = UI_COPY[language];

  return (
    <section
      aria-label={copy.activePromptTitle}
      className="rounded-2xl border-2 border-[#EA580C] bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="mb-2 flex items-center gap-2">
        <Volume2 className="h-5 w-5 text-[#C2410C]" />
        <span className="text-xs font-black uppercase tracking-wider text-[#C2410C] sm:text-sm">
          {copy.activePromptTitle}
        </span>
      </div>

      <p className="text-lg font-extrabold leading-relaxed text-[#111827] sm:text-xl">
        {activePrompt}
      </p>

      {userTranscript && (
        <div className="mt-3 rounded-xl border border-[#14532D]/20 bg-green-50 px-3.5 py-2.5 text-sm font-bold text-[#14532D] sm:text-base">
          Farmer: “{userTranscript}”
        </div>
      )}
    </section>
  );
}
