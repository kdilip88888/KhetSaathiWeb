import { Activity, Download } from 'lucide-react';
import {
  downloadLatencyCsv,
  summarizeLatency,
} from '../../services/latencyTracker';
import type { LatencyEvent, LatencyEventType } from '../../types/khetsaathi';

interface LatencyPanelProps {
  events: LatencyEvent[];
}

const EVENT_TYPE_LABELS: Record<LatencyEventType, string> = {
  frame_send: 'Frame Send',
  utterance_to_audio: 'Speech → 1st Audio',
  frame_to_reply: 'Frame → Next Reply',
};

function fmtMs(val: number | null): string {
  return val === null ? '—' : `${val} ms`;
}

export function LatencyPanel({ events }: LatencyPanelProps) {
  const frameSendStats = summarizeLatency(events, 'frame_send');
  const utteranceStats = summarizeLatency(events, 'utterance_to_audio');
  const frameReplyStats = summarizeLatency(events, 'frame_to_reply');

  const last50 = [...events].slice(-50).reverse();

  return (
    <section
      aria-label="Latency panel"
      className="rounded-2xl border-2 border-[#14532D]/25 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-[#EA580C]" />
          <h2 className="text-base font-extrabold text-[#14532D] sm:text-lg">
            Latency Panel
          </h2>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
            Last {last50.length} / 50
          </span>
        </div>

        <button
          type="button"
          onClick={() => downloadLatencyCsv(events)}
          disabled={events.length === 0}
          className="flex min-h-[40px] items-center gap-1.5 rounded-xl border-2 border-[#14532D] bg-[#14532D] px-3.5 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Median & Slowest 5% Summary Cards */}
      <div className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {[
          { title: 'Frame Send', stats: frameSendStats },
          { title: 'Speech → 1st Audio', stats: utteranceStats },
          { title: 'Frame → Next Reply', stats: frameReplyStats },
        ].map((card) => (
          <div
            key={card.title}
            className="rounded-xl border-2 border-slate-200 bg-[#FFFBF5] p-3"
          >
            <div className="flex items-center justify-between gap-1">
              <p className="text-xs font-black text-[#14532D]">{card.title}</p>
              <span className="text-[11px] font-bold text-slate-500">
                n={card.stats.count}
              </span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
              <div>
                <p className="font-semibold text-slate-600">Median</p>
                <p className="text-sm font-black text-[#111827]">
                  {fmtMs(card.stats.medianMs)}
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-600">Slowest 5%</p>
                <p className="text-sm font-black text-[#C2410C]">
                  {fmtMs(card.stats.slowest5PctMs)}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Last 50 Events Table */}
      {last50.length === 0 ? (
        <p className="text-sm font-semibold text-slate-600">
          No latency events logged yet. Speak or open Evidence Mode to record frame and reply timings.
        </p>
      ) : (
        <div className="max-h-64 overflow-auto rounded-xl border border-slate-200">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 bg-[#14532D] text-white">
              <tr>
                <th className="px-3 py-2 font-extrabold">Time</th>
                <th className="px-3 py-2 font-extrabold">Event</th>
                <th className="px-3 py-2 font-extrabold">Latency</th>
                <th className="px-3 py-2 font-extrabold">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {last50.map((ev) => (
                <tr key={ev.id} className="hover:bg-orange-50/40">
                  <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] font-semibold text-slate-700">
                    {ev.timestampIso.slice(11, 23)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 font-extrabold text-[#14532D]">
                    {EVENT_TYPE_LABELS[ev.type]}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 font-black text-[#C2410C]">
                    {ev.durationMs} ms
                  </td>
                  <td className="px-3 py-2 font-medium text-slate-700">
                    {ev.detail}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
