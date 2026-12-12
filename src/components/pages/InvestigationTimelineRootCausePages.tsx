import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Clock,
  FileSearch,
  Layers,
  MessageSquareCode,
  Search,
  Sparkles,
} from 'lucide-react';
import type {
  IncidentAnalysis,
  LogSeverity,
  TimelineEvent,
  WorkspacePageId,
} from '../../types/incident.ts';

/* -------------------------------------------------------------------------- */
/* 1. Incident Investigation Page                                             */
/* -------------------------------------------------------------------------- */

interface InvestigationProps {
  incident: IncidentAnalysis;
  onAskCopilot: (prompt: string) => void;
}

export const IncidentInvestigationPage: React.FC<InvestigationProps> = ({
  incident,
  onAskCopilot,
}) => {
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<LogSeverity | 'ALL'>('ALL');
  const [serviceFilter, setServiceFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'logs' | 'clusters'>('logs');
  const [expandedLineIds, setExpandedLineIds] = useState<Record<string, boolean>>({});

  const services = useMemo(
    () => incident.metrics.serviceStats.map((s) => s.service),
    [incident.metrics.serviceStats]
  );

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return incident.parsedLogs.filter((l) => {
      if (severityFilter !== 'ALL' && l.severity !== severityFilter) return false;
      if (serviceFilter !== 'ALL' && l.service !== serviceFilter) return false;
      if (!q) return true;
      return (
        l.message.toLowerCase().includes(q) ||
        l.service.toLowerCase().includes(q) ||
        (l.traceId && l.traceId.toLowerCase().includes(q))
      );
    });
  }, [incident.parsedLogs, search, severityFilter, serviceFilter]);

  const toggleExpand = (id: string) => {
    setExpandedLineIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[var(--line)]">
        <div>
          <p className="text-xs font-semibold text-blue-600 dark:text-[#fd9c36]">
            Browse Logs
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-slate-950 dark:text-[#f4f1eb]">
            Logs & Stack Traces
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-[#9ca3af]">
            {incident.sourceLabel} · {filteredLogs.length} lines · {incident.metrics.clusters.length} unique patterns
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg border border-[var(--line)] bg-[var(--surface-subtle)] self-start">
          <button
            type="button"
            onClick={() => setViewMode('logs')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
              viewMode === 'logs'
                ? 'bg-[var(--surface-card)] text-slate-950 dark:text-[#fd9c36] border border-[var(--line)]'
                : 'text-slate-600 dark:text-[#9ca3af]'
            }`}
          >
            <FileSearch className="w-3.5 h-3.5" />
            <span>All Lines</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('clusters')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
              viewMode === 'clusters'
                ? 'bg-[var(--surface-card)] text-slate-950 dark:text-[#fd9c36] border border-[var(--line)]'
                : 'text-slate-600 dark:text-[#9ca3af]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Grouped Patterns ({incident.metrics.clusters.length})</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-6 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by message, trace_id, or exception..."
            className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface-card)] pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-[#f4f1eb] placeholder:text-slate-400"
          />
        </div>
        <div className="md:col-span-3">
          <select
            aria-label="Filter logs by service"
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface-card)] px-3 py-2 text-xs text-slate-800 dark:text-[#f4f1eb] cursor-pointer"
          >
            <option value="ALL">All Services</option>
            {services.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-3">
          <select
            aria-label="Filter logs by severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as LogSeverity | 'ALL')}
            className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface-card)] px-3 py-2 text-xs text-slate-800 dark:text-[#f4f1eb] cursor-pointer"
          >
            <option value="ALL">All Severities</option>
            <option value="FATAL">FATAL</option>
            <option value="ERROR">ERROR</option>
            <option value="WARN">WARN</option>
            <option value="INFO">INFO</option>
          </select>
        </div>
      </div>

      {viewMode === 'logs' ? (
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-card)] divide-y divide-[var(--line)]">
          {filteredLogs.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No log entries match your current filter criteria.
            </div>
          ) : (
            filteredLogs.map((log) => {
              const expanded = Boolean(expandedLineIds[log.id]);
              const sevColor =
                log.severity === 'FATAL' || log.severity === 'ERROR'
                  ? 'text-rose-600 dark:text-rose-400'
                  : log.severity === 'WARN'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-blue-600 dark:text-cyan-400';

              return (
                <div key={log.id} className="p-3.5 hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => toggleExpand(log.id)}
                      className="flex-1 min-w-0 text-left flex items-start gap-2.5 cursor-pointer"
                    >
                      {expanded ? (
                        <ChevronDown className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1 font-mono text-xs">
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="text-slate-400 tabular-nums">L{log.lineNumber}</span>
                          <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                            {log.timestamp}
                          </span>
                          <span className={`font-semibold ${sevColor}`}>{log.severity}</span>
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {log.service}
                          </span>
                          {typeof log.latencyMs === 'number' && (
                            <span className="text-slate-500 tabular-nums">
                              {log.latencyMs}ms
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-slate-800 dark:text-slate-200 break-words">
                          {log.message}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onAskCopilot(
                          `Explain log line L${log.lineNumber} from ${log.service}: "${log.message}" and how it connects to the incident root cause.`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-blue-400 dark:hover:border-cyan-500 cursor-pointer shrink-0"
                    >
                      <MessageSquareCode className="w-3 h-3" />
                      <span>Ask Copilot</span>
                    </button>
                  </div>

                  {expanded && (
                    <div className="mt-3 ml-6 rounded-lg bg-slate-950 text-slate-200 p-3 font-mono text-[11px] space-y-1.5 overflow-x-auto">
                      <div className="text-slate-400">Template: {log.template}</div>
                      {log.traceId && <div className="text-cyan-400">Trace ID: {log.traceId}</div>}
                      {log.stackTrace && log.stackTrace.length > 0 && (
                        <pre className="text-rose-300 whitespace-pre-wrap pt-1">
                          {log.stackTrace.join('\n')}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-card)] divide-y divide-[var(--line)]">
          {incident.metrics.clusters.map((cluster) => (
            <div key={cluster.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-mono">
                  <span className="font-semibold text-rose-600 dark:text-rose-400">
                    {cluster.severity}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-700 dark:text-slate-300">
                    {cluster.services.join(', ')}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-500">First L{cluster.sampleLineNumber}</span>
                </div>
                <div className="mt-1 font-mono text-xs text-slate-900 dark:text-slate-100 break-words">
                  {cluster.template}
                </div>
              </div>
              <div className="font-mono text-sm font-bold tabular-nums text-blue-600 dark:text-cyan-400 shrink-0">
                ×{cluster.count}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Timeline Page                                                           */
/* -------------------------------------------------------------------------- */

interface TimelinePageProps {
  incident: IncidentAnalysis;
  onNavigate: (page: WorkspacePageId) => void;
}

export const TimelinePage: React.FC<TimelinePageProps> = ({ incident, onNavigate }) => {
  const [phaseFilter, setPhaseFilter] = useState<TimelineEvent['phase'] | 'ALL'>('ALL');
  const [expandedId, setExpandedId] = useState<string | null>(incident.timeline[0]?.id ?? null);

  const phases: Array<TimelineEvent['phase'] | 'ALL'> = [
    'ALL',
    'Precursor',
    'Trigger',
    'Cascade',
    'Impact',
    'Recovery',
  ];

  const items = incident.timeline.filter(
    (e) => phaseFilter === 'ALL' || e.phase === phaseFilter
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[var(--line)]">
        <div>
          <p className="text-xs font-semibold text-blue-600 dark:text-[#fd9c36]">
            Timeline
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-slate-950 dark:text-[#f4f1eb]">
            Order of Events
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg border border-[var(--line)] bg-[var(--surface-subtle)]">
          {phases.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPhaseFilter(p)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                phaseFilter === p
                  ? 'bg-[var(--surface-card)] text-slate-950 dark:text-[#fd9c36] border border-[var(--line)]'
                  : 'text-slate-600 dark:text-[#9ca3af] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-10 text-center text-xs text-slate-500">
          No timeline events recorded for this phase filter.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((ev, idx) => {
            const isOpen = expandedId === ev.id;
            const phaseColor =
              ev.phase === 'Trigger' || ev.phase === 'Impact'
                ? 'text-rose-600 dark:text-rose-400'
                : ev.phase === 'Cascade'
                ? 'text-amber-600 dark:text-[#fd9c36]'
                : ev.phase === 'Recovery'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-blue-600 dark:text-cyan-400';

            return (
              <div
                key={ev.id}
                className="rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-5"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : ev.id)}
                  className="w-full text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="w-7 h-7 rounded-lg border border-[var(--line)] bg-[var(--surface-subtle)] flex items-center justify-center font-mono text-xs font-bold text-slate-700 dark:text-[#f4f1eb] shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono tabular-nums text-slate-500 dark:text-[#9ca3af] inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {ev.timestamp}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-semibold ${phaseColor}`}>{ev.phase}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-medium text-slate-800 dark:text-[#f4f1eb]">
                          {ev.service}
                        </span>
                      </div>
                      <h3 className="mt-1 font-display text-sm font-bold text-slate-950 dark:text-[#f4f1eb]">
                        {ev.title}
                      </h3>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-xs font-mono text-slate-500 shrink-0">
                    {typeof ev.latencyMs === 'number' && <span>{ev.latencyMs}ms</span>}
                    {ev.evidenceLineNumber && <span>L{ev.evidenceLineNumber}</span>}
                    {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  </div>
                </button>

                {isOpen && (
                  <div className="mt-4 pt-4 border-t border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-[#b4b0a8]">
                      {ev.detail}
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate('log-studio')}
                      className="text-xs font-semibold text-blue-600 dark:text-[#fd9c36] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      Inspect in Log Studio →
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Root Cause Explorer Page                                                */
/* -------------------------------------------------------------------------- */

interface RootCauseProps {
  incident: IncidentAnalysis;
  onAskCopilot: (prompt: string) => void;
  onNavigate: (page: WorkspacePageId) => void;
}

export const RootCauseExplorerPage: React.FC<RootCauseProps> = ({
  incident,
  onAskCopilot,
  onNavigate,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--line)]">
        <div>
          <p className="text-xs font-semibold text-blue-600 dark:text-[#fd9c36]">
            Diagnosis
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-slate-950 dark:text-[#f4f1eb]">
            Root Cause Breakdown
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('analytics-topology')}
          className="text-xs font-semibold text-blue-600 dark:text-[#fd9c36] hover:underline cursor-pointer self-start sm:self-auto"
        >
          Open Charts & Service Map →
        </button>
      </div>

      {incident.rootCauseHypotheses.length === 0 ? (
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-10 text-center space-y-3">
          <Sparkles className="w-6 h-6 text-slate-400 mx-auto" />
          <div className="text-sm font-semibold text-slate-900 dark:text-[#f4f1eb]">
            No Root Causes Yet
          </div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Upload or paste logs in Upload & Logs and click Analyze Logs to find root causes.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {incident.rootCauseHypotheses.map((hyp, idx) => (
            <div
              key={hyp.id}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-6 space-y-4"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-500 dark:text-[#9ca3af]">
                    Hypothesis {idx + 1} · Confidence: {hyp.confidenceLabel} · Services:{' '}
                    <span className="font-mono text-slate-800 dark:text-[#f4f1eb]">
                      {hyp.affectedServices.join(', ')}
                    </span>
                  </div>
                  <h2 className="mt-1 font-display text-lg font-bold text-slate-950 dark:text-[#f4f1eb]">
                    {hyp.title}
                  </h2>
                </div>
                <div className="font-mono text-2xl font-bold tabular-nums text-blue-600 dark:text-[#fd9c36] shrink-0">
                  {hyp.probability}%
                </div>
              </div>

              <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-blue-600 dark:bg-[#fd9c36]"
                  style={{ width: `${Math.min(100, Math.max(4, hyp.probability))}%` }}
                />
              </div>

              <div className="font-mono text-xs text-blue-600 dark:text-cyan-400">
                Mechanism: {hyp.mechanism}
              </div>

              <p className="text-sm leading-relaxed text-slate-600 dark:text-[#b4b0a8]">
                {hyp.summary}
              </p>

              {hyp.evidenceSnippets.length > 0 && (
                <div className="space-y-2 pt-2">
                  <div className="text-xs font-semibold text-slate-700 dark:text-[#d6d3cd]">
                    Supporting Log Evidence ({hyp.evidenceLineNumbers.map((l) => `L${l}`).join(', ')})
                  </div>
                  <div className="space-y-1.5">
                    {hyp.evidenceSnippets.map((snip, i) => (
                      <div
                        key={i}
                        className="rounded-lg bg-[#08090c] border border-[var(--line)] text-[#f4f1eb] px-3.5 py-2 font-mono text-xs"
                      >
                        {snip}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {hyp.contradictingNotes && (
                <div className="rounded-lg border border-amber-200 dark:border-[#fd9c36]/40 bg-amber-50/60 dark:bg-[#fd9c36]/10 p-3 text-xs text-amber-800 dark:text-[#fd9c36]">
                  <strong>Qualification / Contradicting Evidence:</strong> {hyp.contradictingNotes}
                </div>
              )}

              <div className="pt-2 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() =>
                    onAskCopilot(
                      `Critically evaluate hypothesis "${hyp.title}" (${hyp.probability}%). What additional verification checks should we run?`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 dark:bg-[#fd9c36] dark:hover:bg-[#ffae57] px-3.5 py-2 text-xs font-bold text-white dark:text-[#08090c] cursor-pointer"
                >
                  <MessageSquareCode className="w-3.5 h-3.5" />
                  <span>Verify with Copilot</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('remediation-reports')}
                  className="rounded-lg border border-[var(--line)] px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-[#f4f1eb] hover:border-slate-400 dark:hover:border-slate-600 cursor-pointer"
                >
                  View Mitigations
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
