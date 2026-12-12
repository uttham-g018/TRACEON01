import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { IncidentAnalysis, LogSeverity } from '../../types/incident.ts';

interface LogAnalyticsPageProps {
  incident: IncidentAnalysis;
  theme: 'dark' | 'light';
}

const SEVERITY_COLORS: Record<LogSeverity, string> = {
  FATAL: '#e11d48',
  ERROR: '#f43f5e',
  WARN: '#f59e0b',
  INFO: '#06b6d4',
  DEBUG: '#64748b',
};

export const LogAnalyticsPage: React.FC<LogAnalyticsPageProps> = ({ incident, theme }) => {
  const [hoveredCell, setHoveredCell] = useState<{
    service: string;
    bucket: string;
    errorCount: number;
    warnCount: number;
  } | null>(null);

  const gridStroke = theme === 'dark' ? 'rgba(244,241,235,0.08)' : 'rgba(15,23,42,0.08)';
  const axisTick = theme === 'dark' ? '#9ca3af' : '#475569';
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#0f131c' : '#ffffff',
    borderColor: theme === 'dark' ? '#232732' : '#e2e8f0',
    borderRadius: '0.75rem',
    fontSize: '12px',
  };

  const severityData = useMemo(
    () =>
      (Object.keys(incident.metrics.severityCounts) as LogSeverity[])
        .map((sev) => ({
          name: sev,
          value: incident.metrics.severityCounts[sev],
          color: SEVERITY_COLORS[sev],
        }))
        .filter((d) => d.value > 0),
    [incident.metrics.severityCounts]
  );

  const tokenComparisonData = [
    { name: 'Raw Log Tokens', tokens: incident.metrics.rawTokenCount },
    { name: 'Compressed Payload', tokens: incident.metrics.compressedTokenCount },
  ];

  const buckets = useMemo(
    () => incident.metrics.timeSeries.map((t) => t.bucket),
    [incident.metrics.timeSeries]
  );
  const services = useMemo(
    () => incident.metrics.serviceStats.map((s) => s.service),
    [incident.metrics.serviceStats]
  );

  const heatmapLookup = useMemo(() => {
    const map = new Map<string, (typeof incident.metrics.heatmap)[number]>();
    for (const c of incident.metrics.heatmap) {
      map.set(`${c.service}__${c.bucket}`, c);
    }
    return map;
  }, [incident.metrics.heatmap]);

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-[var(--line)] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-blue-600 dark:text-[#fd9c36]">
            Charts
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-slate-950 dark:text-[#f4f1eb]">
            Log Charts & Error Patterns
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-[#9ca3af]">
            Built from parsed logs · {incident.sourceLabel}
          </p>
        </div>
        <div className="font-mono text-xs tabular-nums text-slate-600 dark:text-[#d6d3cd]">
          {incident.metrics.totalLines} lines · {incident.metrics.compressionRatioPct}% noise cut
        </div>
      </div>

      {/* Row 1: Error Frequency Line Chart + Severity Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-6">
          <h2 className="font-display text-base font-bold text-slate-950 dark:text-[#f4f1eb]">
            Errors Over Time
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#9ca3af] mb-4">
            Errors, warnings, and total lines per time bucket
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={incident.metrics.timeSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="bucket" tick={{ fill: axisTick, fontSize: 11 }} />
                <YAxis tick={{ fill: axisTick, fontSize: 11 }} allowDecimals={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line type="monotone" dataKey="errors" name="Errors" stroke="#f43f5e" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="warns" name="Warnings" stroke="#fd9c36" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="total" name="Total Lines" stroke={theme === 'dark' ? '#22d3ee' : '#2563eb'} strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-slate-950 dark:text-[#f4f1eb]">
              Log Levels
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#9ca3af]">
              Across {incident.metrics.totalLines} lines
            </p>
          </div>
          <div className="h-48 w-full my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={severityData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={45}
                  outerRadius={74}
                  paddingAngle={3}
                >
                  {severityData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
            {severityData.map((d) => (
              <div key={d.name} className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <span className="w-2.5 h-2.5 rounded-xs" style={{ backgroundColor: d.color }} />
                  {d.name}
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">{d.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2: Service Comparison Bar Chart + Token Compression Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-6">
          <h2 className="font-display text-base font-bold text-slate-950 dark:text-[#f4f1eb]">
            Errors by Service
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#9ca3af] mb-4">
            Most affected services first
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={incident.metrics.serviceStats}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="service" tick={{ fill: axisTick, fontSize: 11 }} />
                <YAxis tick={{ fill: axisTick, fontSize: 11 }} allowDecimals={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="errors" name="Errors" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                <Bar dataKey="warns" name="Warnings" fill="#fd9c36" radius={[4, 4, 0, 0]} />
                <Bar dataKey="total" name="Total Logs" fill={theme === 'dark' ? '#22d3ee' : '#2563eb'} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-6">
          <h2 className="font-display text-base font-bold text-slate-950 dark:text-[#f4f1eb]">
            Token Savings
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#9ca3af] mb-4">
            {incident.metrics.compressionRatioPct}% smaller after grouping repeated lines
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tokenComparisonData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis type="number" tick={{ fill: axisTick, fontSize: 11 }} />
                <YAxis type="category" dataKey="name" width={125} tick={{ fill: axisTick, fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="tokens" name="Tokens" radius={[0, 6, 6, 0]}>
                  <Cell fill="#64748b" />
                  <Cell fill={theme === 'dark' ? '#fd9c36' : '#2563eb'} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 3: Service x Time Error Heatmap */}
      <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-card)] p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-950 dark:text-[#f4f1eb]">
              Error Heatmap (Service × Time)
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#9ca3af]">
              Hover any cell to see exact error counts
            </p>
          </div>
          {hoveredCell && (
            <div className="font-mono text-xs text-slate-700 dark:text-slate-200">
              {hoveredCell.service} @ {hoveredCell.bucket} — {hoveredCell.errorCount} errors, {hoveredCell.warnCount} warns
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[560px]">
            <div className="grid gap-1.5" style={{ gridTemplateColumns: `160px repeat(${Math.max(1, buckets.length)}, minmax(0, 1fr))` }}>
              <div className="text-[11px] font-medium text-slate-500 py-1">Service</div>
              {buckets.map((b) => (
                <div key={b} className="text-center font-mono text-[11px] text-slate-500 py-1">
                  {b}
                </div>
              ))}

              {services.map((svc) => (
                <React.Fragment key={svc}>
                  <div className="font-mono text-xs text-slate-800 dark:text-slate-200 py-2 pr-2 truncate">
                    {svc}
                  </div>
                  {buckets.map((b) => {
                    const cell = heatmapLookup.get(`${svc}__${b}`);
                    const intensity = cell?.intensity ?? 0;
                    const errCount = cell?.errorCount ?? 0;
                    const warnCount = cell?.warnCount ?? 0;
                    const bg =
                      intensity === 0
                        ? theme === 'dark'
                          ? 'rgba(30,41,59,0.45)'
                          : 'rgba(241,245,249,1)'
                        : errCount > 0
                        ? `rgba(244, 63, 94, ${Math.max(0.22, intensity)})`
                        : `rgba(245, 158, 11, ${Math.max(0.2, intensity)})`;

                    return (
                      <div
                        key={`${svc}-${b}`}
                        onMouseEnter={() =>
                          setHoveredCell({ service: svc, bucket: b, errorCount: errCount, warnCount })
                        }
                        style={{ backgroundColor: bg }}
                        className="h-8 rounded-md border border-slate-200/40 dark:border-slate-800/60 flex items-center justify-center font-mono text-[11px] tabular-nums text-slate-900 dark:text-white transition-transform hover:scale-105 cursor-default"
                      >
                        {errCount + warnCount > 0 ? errCount + warnCount : ''}
                      </div>
                    );
                  })}
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
