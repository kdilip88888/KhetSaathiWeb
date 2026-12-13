import type { LatencyEvent, LatencyEventType } from '../types/khetsaathi';

export interface LatencyMetricSummary {
  count: number;
  medianMs: number | null;
  slowest5PctMs: number | null;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function computePercentile(sortedAsc: number[], p: number): number | null {
  if (sortedAsc.length === 0) return null;
  const idx = Math.min(
    sortedAsc.length - 1,
    Math.max(0, Math.ceil(p * sortedAsc.length) - 1)
  );
  return round1(sortedAsc[idx]);
}

function computeMedian(sortedAsc: number[]): number | null {
  if (sortedAsc.length === 0) return null;
  const mid = Math.floor(sortedAsc.length / 2);
  if (sortedAsc.length % 2 === 0) {
    return round1((sortedAsc[mid - 1] + sortedAsc[mid]) / 2);
  }
  return round1(sortedAsc[mid]);
}

export function summarizeLatency(
  events: LatencyEvent[],
  filterType?: LatencyEventType
): LatencyMetricSummary {
  const values = (filterType ? events.filter((e) => e.type === filterType) : events)
    .map((e) => e.durationMs)
    .filter((v) => Number.isFinite(v) && v >= 0)
    .sort((a, b) => a - b);

  return {
    count: values.length,
    medianMs: computeMedian(values),
    slowest5PctMs: computePercentile(values, 0.95),
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildLatencyCsv(events: LatencyEvent[]): string {
  const header = ['timestamp_iso', 'event_type', 'duration_ms', 'detail'];
  const rows = events.map((ev) => [
    escapeCsvCell(ev.timestampIso),
    escapeCsvCell(ev.type),
    escapeCsvCell(round1(ev.durationMs)),
    escapeCsvCell(ev.detail),
  ]);
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function downloadLatencyCsv(events: LatencyEvent[]): void {
  const csv = buildLatencyCsv(events);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `khetsaathi-latency-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
