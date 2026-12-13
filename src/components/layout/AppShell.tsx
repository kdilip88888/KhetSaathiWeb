import type { ReactNode } from 'react';
import { ArrowLeft, Sprout } from 'lucide-react';

interface AppShellProps {
  title: string;
  subtitle?: string;
  backLabel?: string;
  onBack?: () => void;
  rightSlot?: ReactNode;
  children: ReactNode;
}

export function AppShell({
  title,
  subtitle,
  backLabel,
  onBack,
  rightSlot,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-dvh bg-[#F6EFE4] text-[#111827]">
      <header className="sticky top-0 z-30 border-b-4 border-[#EA580C] bg-[#14532D] text-white shadow-md">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 py-1.5 text-sm font-extrabold text-white transition-colors hover:bg-white/20 focus:outline-none focus:ring-4 focus:ring-orange-300"
              >
                <ArrowLeft className="h-5 w-5" />
                <span>{backLabel || 'Back'}</span>
              </button>
            )}

            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EA580C] text-white shadow">
                <Sprout className="h-6 w-6" />
              </span>
              <div>
                <h1 className="text-lg font-black leading-tight tracking-tight sm:text-xl">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-xs font-semibold text-green-100 sm:text-sm">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
          </div>

          {rightSlot && (
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {rightSlot}
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
        {children}
      </main>
    </div>
  );
}
