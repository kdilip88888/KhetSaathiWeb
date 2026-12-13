import { useState } from 'react';
import { FilePlus2, FileSearch, Mic } from 'lucide-react';
import { UI_COPY } from '../data/i18n';
import type { LanguageCode } from '../types/khetsaathi';
import { ExistingClaimsModal } from './ExistingClaimsModal';
import { LanguageSwitch } from './LanguageSwitch';
import { AppShell } from './layout/AppShell';

interface HomeScreenProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  onStartVoiceAssistant: (intent?: 'new_claim' | 'check_status') => void;
}

export function HomeScreen({
  language,
  onLanguageChange,
  onStartVoiceAssistant,
}: HomeScreenProps) {
  const [showClaimsModal, setShowClaimsModal] = useState(false);
  const copy = UI_COPY[language];

  return (
    <AppShell
      title="KhetSaathi"
      subtitle="PM Fasal Bima Yojana • Crop Loss Intimation"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
        <section className="rounded-3xl border-2 border-[#14532D]/25 bg-white p-5 shadow-sm sm:p-6">
          <p className="text-3xl font-black tracking-tight text-[#EA580C] sm:text-4xl">
            {copy.homeGreeting}
          </p>
          <h2 className="mt-1 text-2xl font-black leading-tight text-[#14532D] sm:text-3xl">
            Voice-First Claim Assistant
          </h2>
          <p className="mt-2 text-sm font-semibold text-slate-700 sm:text-base">
            {copy.homeSubtitle}
          </p>

          <div className="mt-5">
            <LanguageSwitch language={language} onChange={onLanguageChange} />
          </div>
        </section>

        <button
          type="button"
          onClick={() => onStartVoiceAssistant('new_claim')}
          className="group flex w-full flex-col items-center justify-center gap-3 rounded-3xl border-4 border-[#0F3D22] bg-[#14532D] px-6 py-7 text-center text-white shadow-xl transition-transform active:scale-[0.98] hover:bg-[#166534] focus:outline-none focus:ring-4 focus:ring-orange-400 sm:flex-row sm:justify-start sm:gap-6 sm:px-8 sm:py-8 sm:text-left"
        >
          <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-4 border-orange-300 bg-[#EA580C] text-white shadow-md transition-transform group-hover:scale-105 sm:h-24 sm:w-24">
            <Mic className="h-10 w-10 sm:h-12 sm:w-12" />
          </span>
          <div>
            <span className="block text-2xl font-black tracking-tight sm:text-3xl">
              {copy.talkToKhetSaathi}
            </span>
            <span className="mt-1 block text-base font-semibold text-green-100 sm:text-lg">
              {copy.talkSubtext}
            </span>
          </div>
        </button>

        <section aria-label={copy.quickActionsTitle} className="space-y-3">
          <h3 className="text-lg font-extrabold text-[#14532D] sm:text-xl">
            {copy.quickActionsTitle}
          </h3>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onStartVoiceAssistant('new_claim')}
              className="flex min-h-[82px] w-full items-center gap-4 rounded-2xl border-2 border-[#EA580C] bg-white p-4 text-left shadow-sm transition-colors hover:bg-orange-50 active:bg-orange-100 focus:outline-none focus:ring-4 focus:ring-orange-300"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EA580C] text-white">
                <FilePlus2 className="h-6 w-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-lg font-extrabold text-[#111827]">
                  {copy.newClaimTitle}
                </p>
                <p className="text-sm font-semibold text-slate-700">
                  {copy.newClaimDesc}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setShowClaimsModal(true)}
              className="flex min-h-[82px] w-full items-center gap-4 rounded-2xl border-2 border-[#14532D] bg-white p-4 text-left shadow-sm transition-colors hover:bg-green-50 active:bg-green-100 focus:outline-none focus:ring-4 focus:ring-green-300"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#14532D] text-white">
                <FileSearch className="h-6 w-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-lg font-extrabold text-[#111827]">
                  {copy.checkStatusTitle}
                </p>
                <p className="text-sm font-semibold text-slate-700">
                  {copy.checkStatusDesc}
                </p>
              </div>
            </button>
          </div>
        </section>
      </div>

      {showClaimsModal && (
        <ExistingClaimsModal
          language={language}
          onClose={() => setShowClaimsModal(false)}
          onAskVoiceAboutClaim={() => {
            setShowClaimsModal(false);
            onStartVoiceAssistant('new_claim');
          }}
        />
      )}
    </AppShell>
  );
}
