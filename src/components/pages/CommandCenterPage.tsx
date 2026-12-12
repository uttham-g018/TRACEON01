import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  GitBranch,
  MessageSquareCode,
  Sparkles,
  UploadCloud,
  Wrench,
} from 'lucide-react';
import type { IncidentAnalysis, WorkspacePageId } from '../../types/incident.ts';

interface CommandCenterPageProps {
  incident: IncidentAnalysis;
  incidents: IncidentAnalysis[];
  theme: 'dark' | 'light';
  onNavigate: (page: WorkspacePageId) => void;
  onSelectIncident: (id: string) => void;
}

export const CommandCenterPage: React.FC<CommandCenterPageProps> = ({
  incident,
  incidents,
  theme,
  onNavigate,
  onSelectIncident,
}) => {
  const topHypothesis = incident.rootCauseHypotheses[0];
  const errorCount = incident.metrics.severityCounts.ERROR + incident.metrics.severityCounts.FATAL;
  const gridStroke = theme === 'dark' ? 'rgba(244,241,235,0.08)' : 'rgba(15,23,42,0.08)';
  const axisTick = theme === 'dark' ? '#9ca3af' : '#475569';

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6 pb-6 border-b border-[var(--line)]">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-slate-500 dark:text-[#9ca3af]">
            <span className="font-bold text-rose-600 dark:text-rose-400">
              {incident.severity} · {incident.status}
            </span>
            <span aria-hidden="true">·</span>
            <span>{incident.sourceLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{incident.durationLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{incident.confidence}% Confidence</span>
          </div>

          <h1 className="mt-2 font-display text-2xl lg:text-3xl font-bold tracking-tight text-slate-950 dark:text-[#f4f1eb] text-balance">
            {incident.title}
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-[#b4b0a8]">
            {incident.summary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('log-studio')}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 dark:bg-[#fd9c36] dark:hover:bg-[#ffae57] px-4 py-2.5 text-xs font-bold text-white dark:text-[#08090c] transition-colors cursor-pointer"
          >
            <UploadCloud className="w-4 h-4" />
            <span>Analyze Logs</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('ai-copilot')}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface-card)] hover:border-slate-400 dark:hover:border-slate-600 px-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-[#f4f1eb] transition-colors cursor-pointer"
          >
            <MessageSquareCode className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
            <span>Ask AI Copilot</span>
          </button>
        </div>
      </div>

      {/* 4 Key Numbers */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-[#9ca3af]">
            Log Lines
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-950 dark:text-[#f4f1eb]">
            {incident.metrics.totalLines.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-[#9ca3af]">
            {incident.metrics.clusters.length} unique patterns
          </div>
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-[#9ca3af]">
            Errors
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
            {errorCount.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-[#9ca3af]">
            {incident.metrics.severityCounts.FATAL} fatal · {incident.metrics.severityCounts.WARN} warnings
          </div>
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-[#9ca3af]">
            Noise Removed
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-blue-600 dark:text-[#fd9c36]">
            {incident.metrics.compressionRatioPct}%
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-[#9ca3af]">
            {incident.metrics.rawTokenCount} → {incident.metrics.compressedTokenCount} tokens
          </div>
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-[#9ca3af]">
            Services
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-950 dark:text-[#f4f1eb]">
            {incident.metrics.serviceStats.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-[#9ca3af]">
            {incident.anomalies.length} spikes found
          </div>
        </div>
      </div>

      {/* Main Root Cause + Errors Over Time */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-[#fd9c36]">
                <Sparkles className="w-4 h-4" />
                <span>Main Root Cause</span>
              </span>
              {topHypothesis && (
                <span className="font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-[#f4f1eb]">
                  {topHypothesis.probability}% Likely
                </span>
              )}
            </div>

            {topHypothesis ? (
              <>
                <h2 className="mt-3 font-display text-lg font-bold text-slate-950 dark:text-[#f4f1eb]">
                  {topHypothesis.title}
                </h2>
                <p className="mt-2 text-xs font-mono text-blue-600 dark:text-cyan-400">
                  {topHypothesis.mechanism}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-[#b4b0a8]">
                  {topHypothesis.summary}
                </p>
                <div className="mt-4 pt-4 border-t border-[var(--line)] text-xs text-slate-500 dark:text-[#9ca3af]">
                  Log lines:{' '}
                  <span className="font-mono text-slate-900 dark:text-[#f4f1eb]">
                    {topHypothesis.evidenceLineNumbers.map((n) => `L${n}`).join(', ') || 'See Upload & Logs'}
                  </span>
                </div>
              </>
            ) : (
              <p className="mt-4 text-sm text-slate-500">No root cause generated yet.</p>
            )}
          </div>

          <div className="mt-6 flex flex-wrap gap-4">
            <button
              type="button"
              onClick={() => onNavigate('timeline-rca')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-[#fd9c36] hover:underline cursor-pointer"
            >
              <span>Timeline & Cause</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('analytics-topology')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-[#b4b0a8] hover:underline cursor-pointer"
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>Service Map</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('remediation-reports')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-[#b4b0a8] hover:underline cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Fixes</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="font-display text-base font-bold text-slate-950 dark:text-[#f4f1eb]">
                Errors Over Time
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#9ca3af]">
                From your log timestamps ({incident.metrics.timeSeries.length} buckets)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics-topology')}
              className="text-xs font-semibold text-blue-600 dark:text-[#fd9c36] hover:underline cursor-pointer"
            >
              All Charts →
            </button>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={incident.metrics.timeSeries}>
                <defs>
                  <linearGradient id="errGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="warnGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#fd9c36" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#fd9c36" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="bucket" tick={{ fill: axisTick, fontSize: 11 }} />
                <YAxis tick={{ fill: axisTick, fontSize: 11 }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: theme === 'dark' ? '#0f131c' : '#ffffff',
                    borderColor: theme === 'dark' ? '#232732' : '#e2e8f0',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                  }}
                />
                <Area type="monotone" dataKey="errors" name="Errors" stroke="#f43f5e" strokeWidth={2} fill="url(#errGrad)" />
                <Area type="monotone" dataKey="warns" name="Warnings" stroke="#fd9c36" strokeWidth={2} fill="url(#warnGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Services Table + Incident Switcher */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-bold text-slate-950 dark:text-[#f4f1eb]">
              Services Breakdown
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('analytics-topology')}
              className="text-xs font-semibold text-blue-600 dark:text-[#fd9c36] hover:underline cursor-pointer"
            >
              Service Map →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--line)] text-slate-500 dark:text-[#9ca3af]">
                  <th className="py-2.5 font-medium">Service</th>
                  <th className="py-2.5 font-medium text-right">Logs</th>
                  <th className="py-2.5 font-medium text-right">Errors</th>
                  <th className="py-2.5 font-medium text-right">Error %</th>
                  <th className="py-2.5 font-medium text-right">P95 Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {incident.metrics.serviceStats.map((svc) => (
                  <tr key={svc.service} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                    <td className="py-2.5 font-mono font-medium text-slate-900 dark:text-[#f4f1eb]">
                      {svc.service}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-[#b4b0a8]">
                      {svc.total}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400 font-semibold">
                      {svc.errors}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-[#f4f1eb]">
                      {svc.errorRatePct}%
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-[#b4b0a8]">
                      {svc.p95LatencyMs > 0 ? `${svc.p95LatencyMs}ms` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-bold text-slate-950 dark:text-[#f4f1eb]">
              Switch Incident
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('remediation-reports')}
              className="text-xs font-semibold text-blue-600 dark:text-[#fd9c36] hover:underline cursor-pointer"
            >
              Reports →
            </button>
          </div>
          <div className="space-y-2.5">
            {incidents.slice(0, 4).map((item) => {
              const isSelected = item.id === incident.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectIncident(item.id)}
                  className={`w-full text-left rounded-lg border p-3.5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-blue-500 dark:border-[#fd9c36] bg-blue-50/50 dark:bg-[#fd9c36]/10'
                      : 'border-[var(--line)] hover:border-slate-400 dark:hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-[#9ca3af]">
                    <span className="font-semibold text-slate-800 dark:text-[#f4f1eb]">
                      {item.severity} · {item.sourceType === 'sample' ? 'Sample' : 'Uploaded'}
                    </span>
                    <span className="font-mono tabular-nums">{item.durationLabel}</span>
                  </div>
                  <div className="mt-1 text-xs font-semibold text-slate-900 dark:text-[#f4f1eb] line-clamp-1">
                    {item.title}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
