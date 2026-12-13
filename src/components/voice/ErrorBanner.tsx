import { AlertTriangle } from 'lucide-react';
import type { LiveErrorState } from '../../types/khetsaathi';

interface ErrorBannerProps {
  error: LiveErrorState;
}

export function ErrorBanner({ error }: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className="rounded-2xl border-2 border-red-700 bg-red-50 p-4 text-red-950 shadow-sm"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-red-700" />
        <div className="min-w-0 flex-1">
          <p className="text-base font-black text-red-900">
            Connection / Audio Error
            {error.closeCode !== undefined ? ` (Close code: ${error.closeCode})` : ''}
          </p>
          <p className="mt-1 break-words text-sm font-bold text-red-900">
            {error.message}
          </p>
          {error.closeReason && (
            <p className="mt-1 break-words text-xs font-semibold text-red-800">
              Close reason: {error.closeReason}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
