import { Mic, MicOff, Square } from 'lucide-react';
import type { AssistantStatus } from '../types/khetsaathi';

interface WaveformMicProps {
  status: AssistantStatus;
  audioLevel: number;
  isMuted: boolean;
  isActiveSession: boolean;
  onPrimaryMicPress: () => void;
  onToggleMute: () => void;
  onStopSession: () => void;
  tapToSpeakLabel: string;
  stopLabel: string;
}

const BAR_WEIGHTS = [
  0.28, 0.42, 0.58, 0.74, 0.88, 0.96, 1.0, 0.92, 1.0, 0.96, 0.88, 0.74, 0.58, 0.42, 0.28,
];

export function WaveformMic({
  status,
  audioLevel,
  isMuted,
  isActiveSession,
  onPrimaryMicPress,
  onToggleMute,
  onStopSession,
  tapToSpeakLabel,
  stopLabel,
}: WaveformMicProps) {
  const effectiveLevel =
    status === 'speaking'
      ? Math.max(0.32, audioLevel)
      : status === 'listening'
        ? Math.max(0.14, audioLevel)
        : 0.06;

  const isSpeaking = status === 'speaking';
  const isListening = status === 'listening';
  const isInterrupted = status === 'interrupted';

  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border-2 border-[#14532D]/25 bg-white p-5 shadow-sm sm:p-6">
      {/* Live Waveform Bars */}
      <div
        aria-hidden="true"
        className="flex h-14 w-full items-center justify-center gap-1.5 sm:h-16"
      >
        {BAR_WEIGHTS.map((weight, idx) => {
          const heightPct = Math.min(
            100,
            Math.max(16, Math.round(effectiveLevel * weight * 100 + (isActiveSession ? 10 : 0)))
          );
          const barColor = isInterrupted
            ? 'bg-red-600'
            : isSpeaking
              ? 'bg-[#EA580C]'
              : isListening
                ? 'bg-[#14532D]'
                : 'bg-slate-300';
          return (
            <span
              key={idx}
              style={{ height: `${heightPct}%` }}
              className={`w-2 rounded-full transition-all duration-100 sm:w-2.5 ${barColor}`}
            />
          );
        })}
      </div>

      {/* Big Mic Button */}
      <div className="relative flex items-center justify-center">
        {(isListening || isSpeaking) && !isMuted && (
          <span
            aria-hidden="true"
            className={`absolute h-28 w-28 animate-ping rounded-full opacity-25 sm:h-32 sm:w-32 ${
              isSpeaking ? 'bg-[#EA580C]' : 'bg-[#14532D]'
            }`}
          />
        )}
        <button
          type="button"
          onClick={onPrimaryMicPress}
          aria-label={
            isActiveSession
              ? isMuted
                ? 'Unmute microphone'
                : 'Microphone active'
              : tapToSpeakLabel
          }
          className={`relative flex h-24 w-24 items-center justify-center rounded-full border-4 text-white shadow-lg transition-transform active:scale-95 focus:outline-none focus:ring-4 focus:ring-orange-300 sm:h-28 sm:w-28 ${
            !isActiveSession
              ? 'border-[#0F3D22] bg-[#14532D] hover:bg-[#166534]'
              : isMuted
                ? 'border-slate-700 bg-slate-600'
                : isSpeaking
                  ? 'border-[#C2410C] bg-[#EA580C]'
                  : 'border-[#0F3D22] bg-[#14532D]'
          }`}
        >
          {isMuted ? (
            <MicOff className="h-11 w-11 sm:h-12 sm:w-12" />
          ) : (
            <Mic className="h-11 w-11 sm:h-12 sm:w-12" />
          )}
        </button>
      </div>

      {/* Action Controls */}
      {isActiveSession ? (
        <div className="flex w-full items-center justify-center gap-3">
          <button
            type="button"
            onClick={onToggleMute}
            className="min-h-[46px] flex-1 rounded-xl border-2 border-[#14532D] bg-white px-4 py-2 text-base font-bold text-[#14532D] transition-colors hover:bg-green-50"
          >
            {isMuted ? 'Unmute Mic' : 'Mute Mic'}
          </button>
          <button
            type="button"
            onClick={onStopSession}
            className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl border-2 border-slate-800 bg-slate-800 px-4 py-2 text-base font-bold text-white transition-colors hover:bg-slate-900"
          >
            <Square className="h-4 w-4 fill-current" />
            <span>{stopLabel}</span>
          </button>
        </div>
      ) : (
        <p className="text-center text-base font-extrabold text-[#14532D] sm:text-lg">
          {tapToSpeakLabel}
        </p>
      )}
    </div>
  );
}
