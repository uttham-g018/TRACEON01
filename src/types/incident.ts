export type LogSeverity = 'FATAL' | 'ERROR' | 'WARN' | 'INFO' | 'DEBUG';

export type IncidentSourceType = 'sample' | 'live_upload' | 'live_paste';

export type WorkspacePageId =
  | 'command-center'
  | 'log-studio'
  | 'timeline-rca'
  | 'analytics-topology'
  | 'ai-copilot'
  | 'remediation-reports';

export interface ParsedLogLine {
  id: string;
  lineNumber: number;
  timestamp: string;
  bucketLabel: string;
  service: string;
  severity: LogSeverity;
  message: string;
  template: string;
  latencyMs?: number;
  traceId?: string;
  raw: string;
  stackTrace?: string[];
}

export interface LogCluster {
  id: string;
  template: string;
  count: number;
  severity: LogSeverity;
  services: string[];
  sampleLineNumber: number;
  firstSeen: string;
  lastSeen: string;
}

export interface ServiceMetric {
  service: string;
  total: number;
  errors: number;
  warns: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  errorRatePct: number;
}

export interface TimeBucketMetric {
  bucket: string;
  total: number;
  errors: number;
  warns: number;
  avgLatencyMs: number;
}

export interface HeatmapCell {
  service: string;
  bucket: string;
  errorCount: number;
  warnCount: number;
  intensity: number;
}

export interface LogMetrics {
  totalLines: number;
  rawTokenCount: number;
  compressedTokenCount: number;
  compressionRatioPct: number;
  severityCounts: Record<LogSeverity, number>;
  serviceStats: ServiceMetric[];
  timeSeries: TimeBucketMetric[];
  heatmap: HeatmapCell[];
  clusters: LogCluster[];
}

export interface RootCauseHypothesis {
  id: string;
  title: string;
  probability: number;
  confidenceLabel: 'High' | 'Medium' | 'Emerging';
  mechanism: string;
  summary: string;
  affectedServices: string[];
  evidenceLineNumbers: number[];
  evidenceSnippets: string[];
  contradictingNotes?: string;
}

export interface TimelineEvent {
  id: string;
  timestamp: string;
  service: string;
  phase: 'Precursor' | 'Trigger' | 'Cascade' | 'Impact' | 'Recovery';
  severity: LogSeverity;
  title: string;
  detail: string;
  evidenceLineNumber?: number;
  latencyMs?: number;
}

export interface AnomalyItem {
  id: string;
  metric: string;
  service: string;
  baseline: string;
  observed: string;
  deviation: string;
  severity: 'critical' | 'warning';
  description: string;
}

export interface ConsequenceItem {
  id: string;
  area: string;
  blastRadius: string;
  userImpact: string;
  slaRisk: string;
  affectedServices: string[];
  estimatedErrorBudgetBurn: string;
}

export interface CausalNode {
  id: string;
  label: string;
  kind: 'trigger' | 'mechanism' | 'failure' | 'cascade' | 'impact';
  service: string;
  detail: string;
  evidenceCount: number;
}

export interface CausalEdge {
  id: string;
  source: string;
  target: string;
  label: string;
}

export interface TopologyNode {
  id: string;
  label: string;
  role: 'gateway' | 'service' | 'database' | 'cache' | 'queue';
  status: 'healthy' | 'degraded' | 'failing';
  errorRatePct: number;
  p95LatencyMs: number;
  rps: number;
  dependencies: string[];
}

export interface TopologyEdge {
  id: string;
  source: string;
  target: string;
  protocol: string;
  status: 'normal' | 'congested' | 'failing';
  latencyMs: number;
}

export interface RemediationAction {
  id: string;
  title: string;
  priority: 'Immediate' | 'Short-Term' | 'Long-Term';
  ownerRole: string;
  estimatedRecovery: string;
  description: string;
  snippetTitle: string;
  snippetCode: string;
  verificationSteps: string[];
  completed?: boolean;
}

export interface AnalysisConfig {
  deduplicationLevel: 'standard' | 'aggressive';
  anomalySensitivity: 'balanced' | 'high';
  includeRemediation: boolean;
  serviceFilter?: string;
  severityFilter?: LogSeverity | 'ALL';
  timeRange?: 'all' | 'last_15m' | 'peak_window';
}

export interface IncidentAnalysis {
  id: string;
  title: string;
  severity: 'P1' | 'P2' | 'P3';
  status: 'Active' | 'Investigating' | 'Mitigated' | 'Resolved';
  sourceType: IncidentSourceType;
  sourceLabel: string;
  createdAt: string;
  durationLabel: string;
  summary: string;
  confidence: number;
  aiStatus: 'verified' | 'partial' | 'error';
  aiError?: string;
  rawLogs: string;
  parsedLogs: ParsedLogLine[];
  metrics: LogMetrics;
  rootCauseHypotheses: RootCauseHypothesis[];
  timeline: TimelineEvent[];
  anomalies: AnomalyItem[];
  consequences: ConsequenceItem[];
  evidenceGraph: {
    nodes: CausalNode[];
    edges: CausalEdge[];
  };
  serviceTopology: {
    nodes: TopologyNode[];
    edges: TopologyEdge[];
  };
  remediations: RemediationAction[];
  suggestedInvestigationSteps: string[];
  suggestedCopilotQuestions: string[];
}

export interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  citations?: Array<{
    lineNumber?: number;
    service: string;
    snippet: string;
  }>;
  followUpQuestions?: string[];
  mode?: 'chat' | 'postmortem' | 'runbook';
}

export interface AppNotification {
  id: string;
  title: string;
  detail: string;
  timestamp: string;
  kind: 'info' | 'alert' | 'success';
  read: boolean;
  targetPage?: WorkspacePageId;
}
