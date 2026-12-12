import type {
  HeatmapCell,
  LogCluster,
  LogMetrics,
  LogSeverity,
  ParsedLogLine,
  ServiceMetric,
  TimeBucketMetric,
} from '../types/incident.ts';

const SEVERITY_REGEX = /\b(FATAL|CRITICAL|CRIT|ERROR|ERR|WARN|WARNING|INFO|DEBUG|TRACE)\b/i;
const ISO_TS_REGEX = /(\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?)/;
const TIME_ONLY_REGEX = /\b(\d{2}:\d{2}:\d{2}(?:\.\d+)?)\b/;
const BRACKET_SERVICE_REGEX = /\[([a-zA-Z0-9._-]{2,32})\]/;
const KV_SERVICE_REGEX = /(?:service|svc|app|component)=([a-zA-Z0-9._-]+)/i;
const LATENCY_REGEX = /(?:latency|duration|elapsed|took|rt)[=:\s]+(\d+(?:\.\d+)?)\s*ms/i;
const TRACE_REGEX = /(?:trace[_-]?id|req[_-]?id|correlation[_-]?id)[=:\s]+([a-zA-Z0-9-]{6,40})/i;

export function normalizeSeverity(raw?: string): LogSeverity {
  if (!raw) return 'INFO';
  const upper = raw.toUpperCase();
  if (upper === 'FATAL' || upper === 'CRITICAL' || upper === 'CRIT') return 'FATAL';
  if (upper === 'ERROR' || upper === 'ERR') return 'ERROR';
  if (upper === 'WARN' || upper === 'WARNING') return 'WARN';
  if (upper === 'DEBUG' || upper === 'TRACE') return 'DEBUG';
  return 'INFO';
}

export function templatizeMessage(message: string): string {
  return message
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<UUID>')
    .replace(/\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b/g, '<IP>')
    .replace(/trace[_-]?id[=:\s]+[a-zA-Z0-9-]+/gi, 'trace_id=<ID>')
    .replace(/req[_-]?id[=:\s]+[a-zA-Z0-9-]+/gi, 'req_id=<ID>')
    .replace(/\b\d+(?:\.\d+)?ms\b/gi, '<MS>ms')
    .replace(/\b0x[0-9a-f]+\b/gi, '<HEX>')
    .replace(/\b\d{4,}\b/g, '<NUM>')
    .replace(/"[^"]{12,}"/g, '"<STR>"')
    .trim();
}

function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}

function extractBucketLabel(timestamp: string, index: number, totalLines: number): string {
  const timeMatch = timestamp.match(/(\d{2}:\d{2})/);
  if (timeMatch) {
    const [hh, mm] = timeMatch[1].split(':');
    const minuteNum = Number.parseInt(mm, 10);
    const bucketMin = Math.floor(minuteNum / 2) * 2;
    return `${hh}:${String(bucketMin).padStart(2, '0')}`;
  }
  const bucketIdx = Math.min(7, Math.floor((index / Math.max(1, totalLines)) * 8));
  return `T+${bucketIdx * 2}m`;
}

function tryParseJsonLog(line: string): Partial<{
  timestamp: string;
  service: string;
  severity: LogSeverity;
  message: string;
  latencyMs: number;
  traceId: string;
}> | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) return null;
  try {
    const obj = JSON.parse(trimmed) as Record<string, unknown>;
    const rawLevel = String(obj.level ?? obj.severity ?? obj.lvl ?? 'INFO');
    const timestamp = String(obj.timestamp ?? obj.ts ?? obj.time ?? obj['@timestamp'] ?? '');
    const service = String(obj.service ?? obj.svc ?? obj.app ?? obj.logger ?? obj.component ?? 'core-service');
    const message = String(obj.message ?? obj.msg ?? obj.error ?? obj.event ?? trimmed);
    const latencyRaw = obj.latencyMs ?? obj.durationMs ?? obj.duration ?? obj.latency;
    const latencyMs = typeof latencyRaw === 'number' ? latencyRaw : typeof latencyRaw === 'string' ? Number.parseFloat(latencyRaw) : undefined;
    const traceId = obj.traceId ?? obj.trace_id ?? obj.requestId ? String(obj.traceId ?? obj.trace_id ?? obj.requestId) : undefined;
    return {
      timestamp,
      service,
      severity: normalizeSeverity(rawLevel),
      message,
      latencyMs: Number.isFinite(latencyMs) ? latencyMs : undefined,
      traceId,
    };
  } catch {
    return null;
  }
}

function parseCsvRow(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

export function parseRawLogs(
  rawText: string,
  options?: {
    serviceFilter?: string;
    severityFilter?: LogSeverity | 'ALL';
    deduplicationLevel?: 'standard' | 'aggressive';
  }
): { parsedLogs: ParsedLogLine[]; metrics: LogMetrics } {
  const rawLines = rawText.split(/\r?\n/);
  const parsed: ParsedLogLine[] = [];

  // Detect structured CSV header (e.g., LineId,Date,Time,Pid,Level,Component,Content,...)
  let csvColumns: Record<string, number> | null = null;
  let startIdx = 0;
  const firstNonEmptyIdx = rawLines.findIndex((l) => l.trim().length > 0);
  if (firstNonEmptyIdx >= 0) {
    const headerCols = parseCsvRow(rawLines[firstNonEmptyIdx]).map((h) => h.toLowerCase());
    if (
      headerCols.length >= 4 &&
      (headerCols.includes('content') || headerCols.includes('message') || headerCols.includes('eventtemplate')) &&
      (headerCols.includes('level') || headerCols.includes('severity') || headerCols.includes('component'))
    ) {
      csvColumns = {};
      headerCols.forEach((name, idx) => {
        csvColumns![name] = idx;
      });
      startIdx = firstNonEmptyIdx + 1;
    }
  }

  for (let i = startIdx; i < rawLines.length; i++) {
    const line = rawLines[i];
    if (!line.trim()) continue;

    if (csvColumns) {
      const cols = parseCsvRow(line);
      const lineNumber = i + 1;
      const getCol = (...names: string[]) => {
        for (const n of names) {
          const idx = csvColumns![n];
          if (typeof idx === 'number' && cols[idx] !== undefined && cols[idx] !== '') {
            return cols[idx];
          }
        }
        return '';
      };

      const rawTime = getCol('time', 'timestamp', 'ts');
      const rawDate = getCol('date');
      const formattedTime = /^\d{6}$/.test(rawTime)
        ? `${rawTime.slice(0, 2)}:${rawTime.slice(2, 4)}:${rawTime.slice(4, 6)}`
        : rawTime;
      const timestamp =
        formattedTime ||
        rawDate ||
        `00:${String(Math.floor(lineNumber / 60)).padStart(2, '0')}:${String(lineNumber % 60).padStart(2, '0')}`;

      const rawSvc = getCol('component', 'service', 'svc', 'app', 'logger');
      const shortSvc = rawSvc.includes('$') ? rawSvc.split('$').pop() || rawSvc : rawSvc;
      const service = (shortSvc.includes('.') ? shortSvc.split('.').pop() : shortSvc) || 'app-runtime';
      const content = getCol('content', 'message', 'msg', 'eventtemplate') || line;
      const levelRaw = getCol('level', 'severity', 'lvl');
      let severity = normalizeSeverity(levelRaw);
      if (!levelRaw || severity === 'INFO') {
        if (/\b(exception|timeout|panic|oomkilled|refused|deadlock|fatal|error|failed)\b/i.test(content)) {
          severity = 'ERROR';
        }
      }

      parsed.push({
        id: `log-${lineNumber}`,
        lineNumber,
        timestamp,
        bucketLabel: extractBucketLabel(timestamp, parsed.length, rawLines.length),
        service,
        severity,
        message: content,
        template: templatizeMessage(content),
        raw: line,
      });
      continue;
    }

    // Attach stack-trace / indented continuation lines to previous log entry
    const isStackContinuation =
      parsed.length > 0 &&
      (/^\s+(at\s|Caused by:|Traceback|File\s"|---|===|\.\.\.)/i.test(line) ||
        (/^\s{2,}/.test(line) && !ISO_TS_REGEX.test(line) && !TIME_ONLY_REGEX.test(line)));

    if (isStackContinuation) {
      const prev = parsed[parsed.length - 1];
      prev.stackTrace = prev.stackTrace ? [...prev.stackTrace, line.trim()] : [line.trim()];
      prev.raw = `${prev.raw}\n${line}`;
      continue;
    }

    const jsonParsed = tryParseJsonLog(line);
    const lineNumber = i + 1;

    if (jsonParsed) {
      const timestamp = jsonParsed.timestamp || `00:00:${String(lineNumber % 60).padStart(2, '0')}`;
      const message = jsonParsed.message || line;
      parsed.push({
        id: `log-${lineNumber}`,
        lineNumber,
        timestamp,
        bucketLabel: extractBucketLabel(timestamp, parsed.length, rawLines.length),
        service: jsonParsed.service || 'core-service',
        severity: jsonParsed.severity || 'INFO',
        message,
        template: templatizeMessage(message),
        latencyMs: jsonParsed.latencyMs,
        traceId: jsonParsed.traceId,
        raw: line,
      });
      continue;
    }

    const isoMatch = line.match(ISO_TS_REGEX);
    const timeMatch = !isoMatch ? line.match(TIME_ONLY_REGEX) : null;
    const timestamp = isoMatch?.[1] ?? timeMatch?.[1] ?? `00:${String(Math.floor(lineNumber / 60)).padStart(2, '0')}:${String(lineNumber % 60).padStart(2, '0')}`;

    const sevMatch = line.match(SEVERITY_REGEX);
    let severity = normalizeSeverity(sevMatch?.[1]);
    if (!sevMatch && /\b(exception|timeout|panic|oomkilled|refused|deadlock|5\d\d|failed)\b/i.test(line)) {
      severity = 'ERROR';
    }

    const kvSvc = line.match(KV_SERVICE_REGEX)?.[1];
    const bracketMatches = [...line.matchAll(/\[([a-zA-Z0-9._-]{2,32})\]/g)].map((m) => m[1]);
    const bracketSvc = bracketMatches.find(
      (token) => !/^(FATAL|CRITICAL|CRIT|ERROR|ERR|WARN|WARNING|INFO|DEBUG|TRACE|\d+)$/i.test(token)
    );
    const colonSvc = line.match(/\b([a-z][a-z0-9-]+-(?:service|api|gateway|worker|db|cache|proxy|engine|ledger|bus))\b/i)?.[1];
    const service = kvSvc ?? bracketSvc ?? colonSvc ?? BRACKET_SERVICE_REGEX.exec(line)?.[1] ?? 'app-runtime';

    const latencyStr = line.match(LATENCY_REGEX)?.[1];
    const latencyMs = latencyStr ? Number.parseFloat(latencyStr) : undefined;
    const traceId = line.match(TRACE_REGEX)?.[1];

    let message = line;
    if (isoMatch) message = message.replace(isoMatch[0], '');
    else if (timeMatch) message = message.replace(timeMatch[0], '');
    if (sevMatch) message = message.replace(sevMatch[0], '');
    message = message.replace(/^\s*[\[\]\-:|]+\s*/, '').trim() || line.trim();

    parsed.push({
      id: `log-${lineNumber}`,
      lineNumber,
      timestamp,
      bucketLabel: extractBucketLabel(timestamp, parsed.length, rawLines.length),
      service,
      severity,
      message,
      template: templatizeMessage(message),
      latencyMs: Number.isFinite(latencyMs) ? latencyMs : undefined,
      traceId,
      raw: line,
    });
  }

  const filtered = parsed.filter((entry) => {
    if (options?.serviceFilter && options.serviceFilter !== 'ALL' && entry.service !== options.serviceFilter) {
      return false;
    }
    if (options?.severityFilter && options.severityFilter !== 'ALL' && entry.severity !== options.severityFilter) {
      return false;
    }
    return true;
  });

  const activeLogs = filtered.length > 0 ? filtered : parsed;
  const metrics = computeLogMetrics(activeLogs, rawText, options?.deduplicationLevel ?? 'standard');
  return { parsedLogs: activeLogs, metrics };
}

export function computeLogMetrics(
  logs: ParsedLogLine[],
  rawText: string,
  dedupLevel: 'standard' | 'aggressive' = 'standard'
): LogMetrics {
  const severityCounts: Record<LogSeverity, number> = {
    FATAL: 0,
    ERROR: 0,
    WARN: 0,
    INFO: 0,
    DEBUG: 0,
  };

  const serviceMap = new Map<
    string,
    { total: number; errors: number; warns: number; latencies: number[] }
  >();
  const bucketMap = new Map<
    string,
    { total: number; errors: number; warns: number; latencies: number[] }
  >();
  const clusterMap = new Map<string, LogCluster>();
  const heatmapMap = new Map<string, { service: string; bucket: string; errorCount: number; warnCount: number }>();

  for (const log of logs) {
    severityCounts[log.severity] += 1;

    const svc = serviceMap.get(log.service) ?? { total: 0, errors: 0, warns: 0, latencies: [] };
    svc.total += 1;
    if (log.severity === 'FATAL' || log.severity === 'ERROR') svc.errors += 1;
    if (log.severity === 'WARN') svc.warns += 1;
    if (typeof log.latencyMs === 'number') svc.latencies.push(log.latencyMs);
    serviceMap.set(log.service, svc);

    const bucket = bucketMap.get(log.bucketLabel) ?? { total: 0, errors: 0, warns: 0, latencies: [] };
    bucket.total += 1;
    if (log.severity === 'FATAL' || log.severity === 'ERROR') bucket.errors += 1;
    if (log.severity === 'WARN') bucket.warns += 1;
    if (typeof log.latencyMs === 'number') bucket.latencies.push(log.latencyMs);
    bucketMap.set(log.bucketLabel, bucket);

    const hmKey = `${log.service}__${log.bucketLabel}`;
    const hm = heatmapMap.get(hmKey) ?? {
      service: log.service,
      bucket: log.bucketLabel,
      errorCount: 0,
      warnCount: 0,
    };
    if (log.severity === 'FATAL' || log.severity === 'ERROR') hm.errorCount += 1;
    if (log.severity === 'WARN') hm.warnCount += 1;
    heatmapMap.set(hmKey, hm);

    const clusterKey = dedupLevel === 'aggressive'
      ? `${log.severity}::${log.template.slice(0, 72)}`
      : `${log.severity}::${log.service}::${log.template}`;
    const existingCluster = clusterMap.get(clusterKey);
    if (existingCluster) {
      existingCluster.count += 1;
      if (!existingCluster.services.includes(log.service)) {
        existingCluster.services.push(log.service);
      }
      existingCluster.lastSeen = log.timestamp;
    } else {
      clusterMap.set(clusterKey, {
        id: `cluster-${clusterMap.size + 1}`,
        template: log.template,
        count: 1,
        severity: log.severity,
        services: [log.service],
        sampleLineNumber: log.lineNumber,
        firstSeen: log.timestamp,
        lastSeen: log.timestamp,
      });
    }
  }

  const serviceStats: ServiceMetric[] = [...serviceMap.entries()]
    .map(([service, s]) => {
      const sortedLat = [...s.latencies].sort((a, b) => a - b);
      const avgLatencyMs =
        sortedLat.length > 0
          ? Math.round(sortedLat.reduce((acc, v) => acc + v, 0) / sortedLat.length)
          : 0;
      const p95LatencyMs =
        sortedLat.length > 0
          ? Math.round(sortedLat[Math.min(sortedLat.length - 1, Math.floor(sortedLat.length * 0.95))])
          : 0;
      return {
        service,
        total: s.total,
        errors: s.errors,
        warns: s.warns,
        avgLatencyMs,
        p95LatencyMs,
        errorRatePct: s.total > 0 ? Number(((s.errors / s.total) * 100).toFixed(1)) : 0,
      };
    })
    .sort((a, b) => b.errors - a.errors || b.total - a.total);

  const timeSeries: TimeBucketMetric[] = [...bucketMap.entries()].map(([bucket, b]) => ({
    bucket,
    total: b.total,
    errors: b.errors,
    warns: b.warns,
    avgLatencyMs:
      b.latencies.length > 0
        ? Math.round(b.latencies.reduce((acc, v) => acc + v, 0) / b.latencies.length)
        : 0,
  }));

  const clusters = [...clusterMap.values()].sort((a, b) => b.count - a.count);

  let maxHeat = 1;
  for (const cell of heatmapMap.values()) {
    const score = cell.errorCount * 2 + cell.warnCount;
    if (score > maxHeat) maxHeat = score;
  }
  const heatmap: HeatmapCell[] = [...heatmapMap.values()].map((cell) => ({
    ...cell,
    intensity: Number(Math.min(1, (cell.errorCount * 2 + cell.warnCount) / maxHeat).toFixed(2)),
  }));

  const rawTokenCount = estimateTokens(rawText);
  const compressedSummaryText = clusters
    .slice(0, 40)
    .map((c) => `[${c.severity} x${c.count}] (${c.services.join(',')}) ${c.template}`)
    .join('\n');
  const compressedTokenCount = Math.min(rawTokenCount, Math.max(24, estimateTokens(compressedSummaryText)));
  const compressionRatioPct =
    rawTokenCount > 0
      ? Number(Math.max(0, ((rawTokenCount - compressedTokenCount) / rawTokenCount) * 100).toFixed(1))
      : 0;

  return {
    totalLines: logs.length,
    rawTokenCount,
    compressedTokenCount,
    compressionRatioPct,
    severityCounts,
    serviceStats,
    timeSeries,
    heatmap,
    clusters,
  };
}
