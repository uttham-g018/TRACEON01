import React, { useMemo, useRef, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  FileCode2,
  Loader2,
  Play,
  SlidersHorizontal,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { SAMPLE_DATASETS } from '../../data/sampleIncidents.ts';
import { parseRawLogs } from '../../lib/logEngine.ts';
import type {
  AnalysisConfig,
  IncidentAnalysis,
  LogSeverity,
  WorkspacePageId,
} from '../../types/incident.ts';

interface LogAnalyzerPageProps {
  activeIncident: IncidentAnalysis;
  theme: 'dark' | 'light';
  onIncidentAnalyzed: (incident: IncidentAnalysis) => void;
  onNavigate: (page: WorkspacePageId) => void;
}

const PROCESSING_STAGES = [
  'Reading log lines',
  'Grouping repeated messages',
  'Finding root cause with AI',
  'Building timeline & fixes',
];

const SEVERITY_COLORS: Record<LogSeverity, string> = {
  FATAL: '#e11d48',
  ERROR: '#f43f5e',
  WARN: '#f59e0b',
  INFO: '#06b6d4',
  DEBUG: '#64748b',
};

function sanitizeApiError(raw?: string | null): string {
  if (!raw) return 'Analysis could not finish right now. Please try again.';
  const trimmed = raw.trim();
  if (trimmed.startsWith('{') || /RESOURCE_EXHAUSTED|quota exceeded|"code":429/i.test(trimmed)) {
    return 'Daily free AI limit reached. Your logs were still parsed locally below—try AI analysis again later or use a billing-enabled key in Settings > Secrets.';
  }
  if (/API_KEY_INVALID|PERMISSION_DENIED/i.test(trimmed)) {
    return 'Check your Gemini API key in Settings > Secrets.';
  }
  return trimmed.length > 220 ? `${trimmed.slice(0, 220)}...` : trimmed;
}

export const LogAnalyzerPage: React.FC<LogAnalyzerPageProps> = ({
  activeIncident,
  theme,
  onIncidentAnalyzed,
  onNavigate,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [titleInput, setTitleInput] = useState('');
  const [rawLogs, setRawLogs] = useState(SAMPLE_DATASETS[0].rawLogs);
  const [sourceType, setSourceType] = useState<'live_upload' | 'live_paste'>('live_paste');
  const [sourceLabel, setSourceLabel] = useState('Pasted Logs');
  const [isDragging, setIsDragging] = useState(false);

  const [serviceFilter, setServiceFilter] = useState<string>('ALL');
  const [severityFilter, setSeverityFilter] = useState<LogSeverity | 'ALL'>('ALL');
  const config: AnalysisConfig = {
    deduplicationLevel: 'standard',
    anomalySensitivity: 'balanced',
    includeRemediation: true,
    timeRange: 'all',
  };

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [stageIndex, setStageIndex] = useState(0);
  const [apiError, setApiError] = useState<string | null>(null);

  // Real-time preview parse of the editor buffer so filters & token estimates are always live
  const previewParse = useMemo(
    () =>
      parseRawLogs(rawLogs, {
        serviceFilter,
        severityFilter,
        deduplicationLevel: config.deduplicationLevel,
      }),
    [rawLogs, serviceFilter, severityFilter, config.deduplicationLevel]
  );

  const discoveredServices = useMemo(() => {
    const base = parseRawLogs(rawLogs);
    return base.metrics.serviceStats.map((s) => s.service);
  }, [rawLogs]);

  const handleFile = async (file: File) => {
    const text = await file.text();
    setRawLogs(text);
    setSourceType('live_upload');
    setSourceLabel(`Uploaded File · ${file.name}`);
    if (!titleInput) {
      setTitleInput(file.name.replace(/\.(log|txt|json|ndjson|csv)$/i, ''));
    }
    setServiceFilter('ALL');
    setSeverityFilter('ALL');
    setApiError(null);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) await handleFile(file);
  };

  const handleLoadSample = (sampleId: string) => {
    const found = SAMPLE_DATASETS.find((s) => s.id === sampleId);
    if (!found) return;
    setRawLogs(found.rawLogs);
    setTitleInput(found.label);
    setSourceType('live_paste');
    setSourceLabel(`Sample Log Buffer · ${found.label}`);
    setServiceFilter('ALL');
    setSeverityFilter('ALL');
    setApiError(null);
  };

  const runAnalysis = async () => {
    if (!rawLogs.trim()) {
      setApiError('Paste or upload log lines before starting analysis.');
      return;
    }

    setIsAnalyzing(true);
    setApiError(null);
    setStageIndex(0);

    const timer = window.setInterval(() => {
      setStageIndex((prev) => Math.min(PROCESSING_STAGES.length - 1, prev + 1));
    }, 650);

    try {
      const response = await fetch('/api/analyze-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawLogs,
          title: titleInput.trim() || undefined,
          sourceType,
          sourceLabel,
          config: {
            ...config,
            serviceFilter,
            severityFilter,
          },
        }),
      });

      const payload = (await response.json()) as {
        incident?: IncidentAnalysis;
        error?: string;
        parsedLogs?: IncidentAnalysis['parsedLogs'];
        metrics?: IncidentAnalysis['metrics'];
      };

      if (!response.ok || !payload.incident) {
        const cleanMsg = sanitizeApiError(payload.error);
        setApiError(cleanMsg);
        // Even if Gemini API returned an error (e.g. missing key or rate limit), load deterministic parsed metrics cleanly labeled partial
        if (payload.parsedLogs && payload.metrics) {
          const partialIncident: IncidentAnalysis = {
            id: `inc-parsed-${Date.now()}`,
            title: titleInput.trim() || 'Parsed Log Stream (Local Analysis)',
            severity: payload.metrics.severityCounts.FATAL > 0 ? 'P1' : 'P2',
            status: 'Investigating',
            sourceType,
            sourceLabel: `${sourceLabel} · Local Parse`,
            createdAt: new Date().toISOString(),
            durationLabel: `${Math.max(1, payload.metrics.timeSeries.length * 2)}m window`,
            summary: cleanMsg,
            confidence: 0,
            aiStatus: 'error',
            aiError: cleanMsg,
            rawLogs,
            parsedLogs: payload.parsedLogs,
            metrics: payload.metrics,
            rootCauseHypotheses: [],
            timeline: payload.parsedLogs
              .filter((l) => l.severity === 'FATAL' || l.severity === 'ERROR')
              .slice(0, 8)
              .map((l, i) => ({
                id: `tl-det-${i}`,
                timestamp: l.timestamp,
                service: l.service,
                phase: i === 0 ? 'Trigger' : 'Cascade',
                severity: l.severity,
                title: `${l.service} ${l.severity}`,
                detail: l.message,
                evidenceLineNumber: l.lineNumber,
                latencyMs: l.latencyMs,
              })),
            anomalies: [],
            consequences: [],
            evidenceGraph: { nodes: [], edges: [] },
            serviceTopology: {
              nodes: payload.metrics.serviceStats.map((s) => ({
                id: s.service,
                label: s.service,
                role: 'service',
                status: s.errors > 2 ? 'failing' : s.errors > 0 ? 'degraded' : 'healthy',
                errorRatePct: s.errorRatePct,
                p95LatencyMs: s.p95LatencyMs,
                rps: s.total * 10,
                dependencies: [],
              })),
              edges: [],
            },
            remediations: [],
            suggestedInvestigationSteps: [
              'Review error clusters and timelines below.',
              'Retry AI synthesis once GEMINI_API_KEY is available.',
            ],
            suggestedCopilotQuestions: ['What triggered the first error in these logs?'],
          };
          onIncidentAnalyzed(partialIncident);
        }
        return;
      }

      setStageIndex(PROCESSING_STAGES.length - 1);
      onIncidentAnalyzed(payload.incident);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Network error calling /api/analyze-logs');
    } finally {
      window.clearInterval(timer);
      setIsAnalyzing(false);
    }
  };

  const severityChartData = (Object.keys(activeIncident.metrics.severityCounts) as LogSeverity[])
    .map((sev) => ({
      name: sev,
      value: activeIncident.metrics.severityCounts[sev],
      color: SEVERITY_COLORS[sev],
    }))
    .filter((d) => d.value > 0);

  const gridStroke = theme === 'dark' ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.08)';
  const axisTick = theme === 'dark' ? '#94a3b8' : '#475569';

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[var(--line)]">
        <div>
          <p className="text-xs font-semibold text-blue-600 dark:text-[#fd9c36]">
            Upload & Logs
          </p>
          <h1 className="mt-1 font-display text-2xl lg:text-3xl font-bold tracking-tight text-slate-950 dark:text-[#f4f1eb]">
            Upload or paste logs to find the root cause
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-slate-500 dark:text-[#9ca3af]">
          <span>{previewParse.metrics.totalLines} lines</span>
          <span>·</span>
          <span>{previewParse.metrics.rawTokenCount} tokens</span>
          <span>·</span>
          <span className="text-blue-600 dark:text-[#fd9c36] font-semibold">
            {previewParse.metrics.compressionRatioPct}% noise cut
          </span>
        </div>
      </div>

      {/* Studio Input Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Upload + Paste Editor */}
        <div className="lg:col-span-8 space-y-4">
          {/* Drag and Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`rounded-xl border-2 border-dashed p-5 transition-colors flex flex-col sm:flex-row items-center justify-between gap-4 ${
              isDragging
                ? 'border-blue-500 dark:border-[#fd9c36] bg-blue-50/50 dark:bg-[#fd9c36]/10'
                : 'border-[var(--line)] bg-[var(--surface-card)]'
            }`}
          >
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-cyan-500/10 flex items-center justify-center text-blue-600 dark:text-cyan-400 shrink-0">
                <UploadCloud className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-[#f4f1eb]">
                  Drop a `.log`, `.txt`, `.json`, or `.ndjson` file here
                </div>
                <div className="text-xs text-slate-500 dark:text-[#9ca3af]">
                  Works with JSON logs or plain server stack traces
                </div>
              </div>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".log,.txt,.json,.ndjson,.csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFile(file);
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-lg border border-[var(--line)] px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-[#f4f1eb] hover:bg-black/5 dark:hover:bg-white/5 whitespace-nowrap cursor-pointer"
            >
              Choose File
            </button>
          </div>

          {/* Sample Incident Selector + Incident Title */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-[#9ca3af] mb-1.5">
                Try Sample Logs
              </label>
              <select
                aria-label="Select sample incident logs"
                onChange={(e) => handleLoadSample(e.target.value)}
                defaultValue={SAMPLE_DATASETS[0].id}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface-card)] px-3 py-2 text-xs text-slate-800 dark:text-[#f4f1eb] cursor-pointer"
              >
                {SAMPLE_DATASETS.map((s) => (
                  <option key={s.id} value={s.id}>
                    [Sample] {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-[#9ca3af] mb-1.5">
                Incident Name (Optional)
              </label>
              <input
                type="text"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="e.g., Payment Timeout"
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface-card)] px-3 py-2 text-xs text-slate-900 dark:text-[#f4f1eb] placeholder:text-slate-400"
              />
            </div>
          </div>

          {/* Paste Logs Editor */}
          <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-card)] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[var(--line)] flex items-center justify-between text-xs text-slate-500 dark:text-[#9ca3af]">
              <span className="inline-flex items-center gap-2 font-mono">
                <FileCode2 className="w-3.5 h-3.5 text-blue-600 dark:text-[#fd9c36]" />
                <span>Paste Logs</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setRawLogs('');
                  setTitleInput('');
                  setSourceType('live_paste');
                  setSourceLabel('Pasted Logs');
                }}
                className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Clear
              </button>
            </div>
            <textarea
              value={rawLogs}
              onChange={(e) => {
                setRawLogs(e.target.value);
                setSourceType('live_paste');
                setSourceLabel('Pasted Logs');
              }}
              rows={12}
              spellCheck={false}
              placeholder="Paste your server, Docker, Kubernetes, or JSON logs here..."
              className="w-full p-4 bg-[#08090c] text-[#f4f1eb] font-mono text-xs leading-relaxed focus:outline-none resize-y"
            />
          </div>
        </div>

        {/* Right: Simple Filters + Run Button */}
        <div className="lg:col-span-4 rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-[#f4f1eb]">
              <SlidersHorizontal className="w-4 h-4 text-blue-600 dark:text-[#fd9c36]" />
              <span>Filters (Optional)</span>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-[#9ca3af] mb-1.5">
                Service
              </label>
              <select
                value={serviceFilter}
                onChange={(e) => setServiceFilter(e.target.value)}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface-subtle)] px-3 py-2 text-xs text-slate-800 dark:text-[#f4f1eb] cursor-pointer"
              >
                <option value="ALL">All Services ({discoveredServices.length})</option>
                {discoveredServices.map((svc) => (
                  <option key={svc} value={svc}>
                    {svc}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-[#9ca3af] mb-1.5">
                Log Level
              </label>
              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value as LogSeverity | 'ALL')}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface-subtle)] px-3 py-2 text-xs text-slate-800 dark:text-[#f4f1eb] cursor-pointer"
              >
                <option value="ALL">All Levels</option>
                <option value="FATAL">FATAL only</option>
                <option value="ERROR">ERROR only</option>
                <option value="WARN">WARN only</option>
                <option value="INFO">INFO only</option>
              </select>
            </div>

            <div className="rounded-lg border border-[var(--line)] bg-[var(--surface-subtle)] p-3.5 text-xs text-slate-600 dark:text-[#9ca3af] leading-relaxed">
              Repeated lines are grouped automatically before AI analysis so large logs stay fast and focused.
            </div>
          </div>

          <div className="pt-4 border-t border-[var(--line)] space-y-3">
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={runAnalysis}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 dark:bg-[#fd9c36] dark:hover:bg-[#ffae57] px-5 py-3 text-sm font-bold text-white dark:text-[#08090c] transition-colors cursor-pointer"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Analyzing...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  <span>Analyze Logs</span>
                </>
              )}
            </button>

            {apiError && (
              <div className="rounded-lg border border-amber-300 dark:border-[#fd9c36]/40 bg-amber-50 dark:bg-[#fd9c36]/10 p-3 text-xs text-amber-900 dark:text-[#f4f1eb] flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-[#fd9c36]" />
                  <div>{apiError}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setApiError(null)}
                  aria-label="Dismiss message"
                  className="text-xs opacity-60 hover:opacity-100 px-1 cursor-pointer"
                >
                  ×
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Processing Steps */}
      {isAnalyzing && (
        <div className="rounded-xl border border-blue-200 dark:border-[#fd9c36]/40 bg-[var(--surface-card)] p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-[#fd9c36] mb-3">
            <Cpu className="w-4 h-4" />
            <span>Analyzing Logs</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            {PROCESSING_STAGES.map((stage, i) => {
              const done = i < stageIndex;
              const current = i === stageIndex;
              return (
                <div
                  key={stage}
                  className={`rounded-lg border p-3 text-xs transition-colors ${
                    current
                      ? 'border-blue-500 dark:border-[#fd9c36] bg-blue-50/70 dark:bg-[#fd9c36]/10 text-slate-900 dark:text-[#f4f1eb]'
                      : done
                      ? 'border-emerald-300 dark:border-emerald-500/40 bg-emerald-50/50 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                      : 'border-[var(--line)] text-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[11px] mb-1">
                    <span>0{i + 1}</span>
                    {done && <CheckCircle2 className="w-3.5 h-3.5" />}
                    {current && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  </div>
                  <div className="leading-snug">{stage}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Results Summary */}
      <div className="space-y-6 pt-4 border-t border-[var(--line)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs text-slate-500 dark:text-[#9ca3af]">
              Latest Result · {activeIncident.sourceLabel}
            </div>
            <h2 className="font-display text-xl font-bold text-slate-950 dark:text-[#f4f1eb]">
              {activeIncident.title}
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('ai-copilot')}
              className="rounded-lg border border-[var(--line)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-[#f4f1eb] hover:border-slate-400 dark:hover:border-slate-600 cursor-pointer"
            >
              Ask AI Copilot
            </button>
            <button
              type="button"
              onClick={() => onNavigate('analytics-topology')}
              className="rounded-lg border border-[var(--line)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-[#f4f1eb] hover:border-slate-400 dark:hover:border-slate-600 cursor-pointer"
            >
              Charts & Map
            </button>
          </div>
        </div>

        {/* Compression & Root Cause */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-[#fd9c36]">
              <Sparkles className="w-4 h-4" />
              <span>Likely Root Causes</span>
            </div>
            {activeIncident.rootCauseHypotheses.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-[#9ca3af]">
                No AI root causes generated yet. Click "Analyze Logs" to run AI analysis.
              </p>
            ) : (
              <div className="space-y-4">
                {activeIncident.rootCauseHypotheses.map((h) => (
                  <div
                    key={h.id}
                    className="rounded-lg border border-[var(--line)] p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-display text-sm font-bold text-slate-950 dark:text-[#f4f1eb]">
                        {h.title}
                      </h3>
                      <span className="font-mono text-xs font-bold tabular-nums text-blue-600 dark:text-[#fd9c36] shrink-0">
                        {h.probability}% ({h.confidenceLabel})
                      </span>
                    </div>
                    <p className="text-xs font-mono text-blue-600 dark:text-cyan-400">
                      {h.mechanism}
                    </p>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-[#b4b0a8]">
                      {h.summary}
                    </p>
                    {h.evidenceSnippets.length > 0 && (
                      <div className="pt-2 space-y-1">
                        {h.evidenceSnippets.slice(0, 2).map((snip, idx) => (
                          <div
                            key={idx}
                            className="font-mono text-[11px] rounded bg-[var(--surface-subtle)] border border-[var(--line)] px-2.5 py-1.5 text-slate-700 dark:text-[#d6d3cd] truncate"
                          >
                            {snip}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Log Reduction + Log Levels */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-6">
              <h3 className="font-display text-sm font-bold text-slate-950 dark:text-[#f4f1eb]">
                Log Noise Reduction
              </h3>
              <div className="mt-4 grid grid-cols-3 gap-3 font-mono tabular-nums">
                <div>
                  <div className="text-[11px] text-slate-500">Raw Tokens</div>
                  <div className="text-lg font-bold text-slate-900 dark:text-[#f4f1eb]">
                    {activeIncident.metrics.rawTokenCount}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Cleaned</div>
                  <div className="text-lg font-bold text-blue-600 dark:text-cyan-400">
                    {activeIncident.metrics.compressedTokenCount}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Saved</div>
                  <div className="text-lg font-bold text-emerald-600 dark:text-[#fd9c36]">
                    {activeIncident.metrics.compressionRatioPct}%
                  </div>
                </div>
              </div>
              <div className="mt-4 h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-blue-600 dark:bg-[#fd9c36] transition-all"
                  style={{ width: `${Math.max(8, 100 - activeIncident.metrics.compressionRatioPct)}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-6">
              <h3 className="font-display text-sm font-bold text-slate-950 dark:text-[#f4f1eb] mb-2">
                Log Levels
              </h3>
              <div className="h-44 w-full flex items-center">
                <ResponsiveContainer width="55%" height="100%">
                  <PieChart>
                    <Pie
                      data={severityChartData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={38}
                      outerRadius={62}
                      paddingAngle={3}
                    >
                      {severityChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: theme === 'dark' ? '#0f131c' : '#ffffff',
                        borderColor: theme === 'dark' ? '#232732' : '#e2e8f0',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="w-[45%] space-y-1.5 text-xs font-mono tabular-nums">
                  {severityChartData.map((d) => (
                    <div key={d.name} className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-slate-700 dark:text-[#d6d3cd]">
                        <span className="w-2.5 h-2.5 rounded-xs" style={{ backgroundColor: d.color }} />
                        <span>{d.name}</span>
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-[#f4f1eb]">{d.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Errors Over Time & Spikes */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-6">
            <h3 className="font-display text-sm font-bold text-slate-950 dark:text-[#f4f1eb] mb-4">
              Errors Over Time
            </h3>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={activeIncident.metrics.timeSeries}>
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
                  <Area type="monotone" dataKey="errors" stroke="#f43f5e" fill="#f43f5e33" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-6 space-y-4">
            <h3 className="font-display text-sm font-bold text-slate-950 dark:text-[#f4f1eb]">
              Spikes & Next Checks
            </h3>
            <div className="space-y-2.5">
              {activeIncident.anomalies.map((anom) => (
                <div
                  key={anom.id}
                  className="rounded-lg border border-[var(--line)] px-3.5 py-2.5 text-xs flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-[#f4f1eb]">
                      {anom.metric} · <span className="font-mono">{anom.service}</span>
                    </div>
                    <div className="text-slate-500 dark:text-[#9ca3af] mt-0.5">
                      Normal {anom.baseline} → Now {anom.observed}
                    </div>
                  </div>
                  <span className="font-mono font-semibold text-rose-600 dark:text-rose-400 shrink-0">
                    {anom.deviation}
                  </span>
                </div>
              ))}
              {activeIncident.suggestedInvestigationSteps.length > 0 && (
                <div className="pt-2 border-t border-[var(--line)]">
                  <div className="text-xs font-semibold text-slate-700 dark:text-[#d6d3cd] mb-1.5">
                    What to check next
                  </div>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-[#9ca3af] list-disc pl-4">
                    {activeIncident.suggestedInvestigationSteps.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
