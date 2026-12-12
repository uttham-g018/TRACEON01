import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckSquare,
  Copy,
  Database,
  Download,
  FileSpreadsheet,
  Search,
  Square,
  Trash2,
  Wrench,
} from 'lucide-react';
import type { IncidentAnalysis, WorkspacePageId } from '../../types/incident.ts';

/* -------------------------------------------------------------------------- */
/* 1. Remediation Center                                                      */
/* -------------------------------------------------------------------------- */

interface RemediationProps {
  incident: IncidentAnalysis;
  onToggleRemediationDone: (incidentId: string, remId: string) => void;
}

export const RemediationCenterPage: React.FC<RemediationProps> = ({
  incident,
  onToggleRemediationDone,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | 'Immediate' | 'Short-Term' | 'Long-Term'>('ALL');

  const items = incident.remediations.filter(
    (r) => priorityFilter === 'ALL' || r.priority === priorityFilter
  );

  const handleCopy = (id: string, code: string) => {
    void navigator.clipboard.writeText(code);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--line)]">
        <div>
          <p className="text-xs font-semibold text-blue-600 dark:text-[#fd9c36] inline-flex items-center gap-1.5">
            <Wrench className="w-3.5 h-3.5" />
            <span>Fixes</span>
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-slate-950 dark:text-[#f4f1eb]">
            Recommended Fixes
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg border border-[var(--line)] bg-[var(--surface-subtle)] self-start">
          {(['ALL', 'Immediate', 'Short-Term', 'Long-Term'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPriorityFilter(p)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                priorityFilter === p
                  ? 'bg-[var(--surface-card)] text-slate-950 dark:text-[#fd9c36] border border-[var(--line)]'
                  : 'text-slate-600 dark:text-[#9ca3af]'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-10 text-center text-xs text-slate-500">
          No remediation playbooks available for this filter.
        </div>
      ) : (
        <div className="space-y-5">
          {items.map((rem) => (
            <div
              key={rem.id}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-6 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span
                      className={`font-semibold ${
                        rem.priority === 'Immediate'
                          ? 'text-rose-600 dark:text-rose-400'
                          : rem.priority === 'Short-Term'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-blue-600 dark:text-cyan-400'
                      }`}
                    >
                      {rem.priority}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Owner: {rem.ownerRole}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">Recovery ETA: {rem.estimatedRecovery}</span>
                  </div>
                  <h2 className="mt-1 font-display text-lg font-bold text-slate-950 dark:text-white">
                    {rem.title}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleRemediationDone(incident.id, rem.id)}
                  className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer shrink-0 ${
                    rem.completed
                      ? 'border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {rem.completed ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                  <span>{rem.completed ? 'Verified Done' : 'Mark Completed'}</span>
                </button>
              </div>

              <p className="text-sm text-slate-600 dark:text-slate-300">{rem.description}</p>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 overflow-hidden">
                <div className="px-4 py-2 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400">
                  <span className="font-mono">{rem.snippetTitle}</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(rem.id, rem.snippetCode)}
                    className="inline-flex items-center gap-1 text-slate-300 hover:text-white cursor-pointer"
                  >
                    {copiedId === rem.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === rem.id ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="p-4 font-mono text-xs overflow-x-auto leading-relaxed">
                  {rem.snippetCode}
                </pre>
              </div>

              {rem.verificationSteps.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Verification Checklist
                  </div>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400 list-disc pl-4">
                    {rem.verificationSteps.map((vs, idx) => (
                      <li key={idx}>{vs}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Incident Memory                                                         */
/* -------------------------------------------------------------------------- */

interface MemoryProps {
  incidents: IncidentAnalysis[];
  activeIncidentId: string;
  onSelectIncident: (id: string) => void;
  onDeleteIncident: (id: string) => void;
  onNavigate: (page: WorkspacePageId) => void;
  onOpenReport: () => void;
}

export const IncidentMemoryPage: React.FC<MemoryProps> = ({
  incidents,
  activeIncidentId,
  onSelectIncident,
  onDeleteIncident,
  onNavigate,
  onOpenReport,
}) => {
  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'ALL' | 'sample' | 'live'>('ALL');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return incidents.filter((inc) => {
      if (sourceFilter === 'sample' && inc.sourceType !== 'sample') return false;
      if (sourceFilter === 'live' && inc.sourceType === 'sample') return false;
      if (!q) return true;
      return (
        inc.title.toLowerCase().includes(q) ||
        inc.summary.toLowerCase().includes(q) ||
        inc.metrics.serviceStats.some((s) => s.service.toLowerCase().includes(q))
      );
    });
  }, [incidents, query, sourceFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--line)]">
        <div>
          <p className="text-xs font-semibold text-blue-600 dark:text-[#fd9c36] inline-flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5" />
            <span>History</span>
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-slate-950 dark:text-[#f4f1eb]">
            Saved Runs
          </h1>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-lg border border-[var(--line)] bg-[var(--surface-subtle)] self-start">
          {([
            { id: 'ALL', label: 'All' },
            { id: 'live', label: 'Uploaded' },
            { id: 'sample', label: 'Samples' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSourceFilter(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                sourceFilter === tab.id
                  ? 'bg-[var(--surface-card)] text-slate-950 dark:text-[#fd9c36] border border-[var(--line)]'
                  : 'text-slate-600 dark:text-[#9ca3af]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search stored incidents by title, root cause, or service..."
          className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface-card)] pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-[#f4f1eb] placeholder:text-slate-400"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filtered.map((inc) => {
          const isCurrent = inc.id === activeIncidentId;
          return (
            <div
              key={inc.id}
              className={`rounded-xl border p-5 flex flex-col justify-between gap-4 bg-[var(--surface-card)] ${
                isCurrent
                  ? 'border-blue-500 dark:border-[#fd9c36]'
                  : 'border-[var(--line)]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-[#9ca3af]">
                  <span>
                    <strong className="text-rose-600 dark:text-rose-400">{inc.severity}</strong> ·{' '}
                    {inc.sourceLabel}
                  </span>
                  <span className="font-mono tabular-nums">{inc.metrics.totalLines} lines</span>
                </div>
                <h2 className="mt-2 font-display text-base font-bold text-slate-950 dark:text-[#f4f1eb]">
                  {inc.title}
                </h2>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-[#b4b0a8] line-clamp-2">
                  {inc.summary}
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--line)]">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectIncident(inc.id);
                      onNavigate('command-center');
                    }}
                    className="text-xs font-semibold text-blue-600 dark:text-[#fd9c36] hover:underline cursor-pointer"
                  >
                    {isCurrent ? 'Active in Workspace' : 'Load into Workspace'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectIncident(inc.id);
                      onOpenReport();
                    }}
                    className="text-xs font-medium text-slate-600 dark:text-[#9ca3af] hover:underline cursor-pointer"
                  >
                    Open Report
                  </button>
                </div>

                {inc.sourceType !== 'sample' && (
                  <button
                    type="button"
                    aria-label="Delete incident from memory"
                    onClick={() => onDeleteIncident(inc.id)}
                    className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Reports Page                                                            */
/* -------------------------------------------------------------------------- */

interface ReportsProps {
  incident: IncidentAnalysis;
}

export const ReportsPage: React.FC<ReportsProps> = ({ incident }) => {
  const [copiedMd, setCopiedMd] = useState(false);

  const markdownReport = useMemo(() => {
    const hypothesesSection = incident.rootCauseHypotheses
      .map(
        (h, i) =>
          `### ${i + 1}. ${h.title} (${h.probability}% confidence)\n- **Mechanism:** ${h.mechanism}\n- **Summary:** ${h.summary}\n- **Evidence Lines:** ${h.evidenceLineNumbers.map((n) => `L${n}`).join(', ')}`
      )
      .join('\n\n');

    const timelineSection = incident.timeline
      .map((t) => `- \`${t.timestamp}\` **[${t.phase}]** (${t.service}): ${t.title} — ${t.detail}`)
      .join('\n');

    const remediationSection = incident.remediations
      .map((r) => `- **[${r.priority}]** ${r.title} (${r.ownerRole}, ETA: ${r.estimatedRecovery})`)
      .join('\n');

    return `# TRACEON Incident Report: ${incident.title}

- **Severity:** ${incident.severity}
- **Status:** ${incident.status}
- **Data Source:** ${incident.sourceLabel}
- **Window:** ${incident.durationLabel}
- **Parsed Log Entries:** ${incident.metrics.totalLines} (${incident.metrics.compressionRatioPct}% token compression)

## Executive Summary
${incident.summary}

## Root-Cause Hypotheses
${hypothesesSection || 'No AI hypotheses generated.'}

## Chronological Timeline
${timelineSection || 'No timeline events recorded.'}

## Remediation Actions
${remediationSection || 'No remediations generated.'}
`;
  }, [incident]);

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--line)]">
        <div>
          <p className="text-xs font-semibold text-blue-600 dark:text-[#fd9c36] inline-flex items-center gap-1.5">
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export</span>
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-slate-950 dark:text-[#f4f1eb]">
            Incident Report
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(markdownReport);
              setCopiedMd(true);
              window.setTimeout(() => setCopiedMd(false), 1500);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface-card)] px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-[#f4f1eb] hover:border-slate-400 dark:hover:border-slate-600 cursor-pointer"
          >
            {copiedMd ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedMd ? 'Copied Markdown' : 'Copy Markdown'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              downloadFile(markdownReport, `${incident.id}-postmortem.md`, 'text/markdown')
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 dark:bg-[#fd9c36] dark:hover:bg-[#ffae57] px-3.5 py-2 text-xs font-bold text-white dark:text-[#08090c] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export .MD</span>
          </button>

          <button
            type="button"
            onClick={() =>
              downloadFile(
                JSON.stringify(incident, null, 2),
                `${incident.id}-bundle.json`,
                'application/json'
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface-card)] px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-[#f4f1eb] hover:border-slate-400 dark:hover:border-slate-600 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export .JSON</span>
          </button>
        </div>
      </div>

      {/* Rendered Report Preview */}
      <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-card)] p-6 lg:p-8 space-y-6">
        <div className="border-b border-[var(--line)] pb-5">
          <div className="text-xs font-mono text-slate-500 dark:text-[#9ca3af]">
            {incident.severity} · {incident.status} · {incident.sourceLabel} · {incident.durationLabel}
          </div>
          <h2 className="mt-1 font-display text-xl lg:text-2xl font-bold text-slate-950 dark:text-[#f4f1eb]">
            {incident.title}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-[#b4b0a8]">
            {incident.summary}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono tabular-nums">
          <div>
            <div className="text-xs text-slate-500">Log Lines</div>
            <div className="text-lg font-bold text-slate-950 dark:text-[#f4f1eb]">
              {incident.metrics.totalLines}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Errors / Fatal</div>
            <div className="text-lg font-bold text-rose-600 dark:text-rose-400">
              {incident.metrics.severityCounts.ERROR + incident.metrics.severityCounts.FATAL}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Token Compression</div>
            <div className="text-lg font-bold text-blue-600 dark:text-[#fd9c36]">
              {incident.metrics.compressionRatioPct}%
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Top Confidence</div>
            <div className="text-lg font-bold text-slate-950 dark:text-[#f4f1eb]">
              {incident.confidence}%
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-[#08090c] border border-[var(--line)] text-[#f4f1eb] p-5 font-mono text-xs overflow-x-auto whitespace-pre-wrap leading-relaxed">
          {markdownReport}
        </div>
      </div>
    </div>
  );
};
