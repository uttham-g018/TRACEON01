import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { parseRawLogs } from './src/lib/logEngine.ts';
import type { AnalysisConfig, CopilotMessage, IncidentAnalysis } from './src/types/incident.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '5mb' }));

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractErrorInfo(err: unknown): { code: number; raw: string } {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  let code = (err as { status?: number; code?: number })?.status ?? (err as { code?: number })?.code ?? 500;

  // Attempt to unwrap SDK JSON error message without leaking raw JSON to the client
  if (raw.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as { error?: { code?: number; status?: string; message?: string } };
      if (typeof parsed?.error?.code === 'number') {
        code = parsed.error.code;
      }
    } catch {
      // ignore non-JSON
    }
  }
  if (/429|RESOURCE_EXHAUSTED|quota exceeded/i.test(raw)) code = 429;
  else if (/403|PERMISSION_DENIED/i.test(raw)) code = 403;
  else if (/API_KEY_INVALID|invalid api key/i.test(raw)) code = 400;
  else if (/404|NOT_FOUND/i.test(raw)) code = 404;
  else if (/503|UNAVAILABLE|overloaded/i.test(raw)) code = 503;

  return { code: typeof code === 'number' ? code : 500, raw };
}

function formatGeminiError(err: unknown, context: 'analyze' | 'copilot'): { statusCode: number; message: string } {
  const { code } = extractErrorInfo(err);
  if (code === 429) {
    return {
      statusCode: 429,
      message:
        context === 'analyze'
          ? 'Daily free AI limit reached. Your logs were still parsed locally below—try AI analysis again later or use a billing-enabled key in Settings > Secrets.'
          : 'Daily free AI limit reached. Please wait a bit before asking another question, or add a billing-enabled key in Settings > Secrets.',
    };
  }
  if (code === 403 || code === 400) {
    return {
      statusCode: code,
      message: 'The Gemini API key is invalid or missing permissions. Check your key in Settings > Secrets.',
    };
  }
  if (code === 404) {
    return {
      statusCode: 502,
      message: 'The AI model is currently unavailable. Please try again shortly.',
    };
  }
  return {
    statusCode: 503,
    message:
      context === 'analyze'
        ? 'AI analysis could not finish right now, so local log parsing is shown below. Please try again in a moment.'
        : 'AI Copilot could not reply right now. Please try again in a moment.',
  };
}

async function generateWithModelFallback(
  ai: GoogleGenAI,
  request: {
    contents: string;
    systemInstruction: string;
    responseSchema: Record<string, unknown>;
  }
) {
  const buildConfig = (thinkingLevel: ThinkingLevel) => ({
    thinkingConfig: { thinkingLevel },
    systemInstruction: request.systemInstruction,
    responseMimeType: 'application/json',
    responseSchema: request.responseSchema,
  });

  try {
    return await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: request.contents,
      config: buildConfig(ThinkingLevel.LOW),
    });
  } catch (primaryErr) {
    const { code } = extractErrorInfo(primaryErr);
    // On quota/rate-limit, availability, or model errors, retry with the secondary free-tier model
    if (code === 429 || code === 503 || code === 404 || code === 500) {
      await new Promise((resolve) => setTimeout(resolve, 600));
      return await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: request.contents,
        config: buildConfig(ThinkingLevel.MINIMAL),
      });
    }
    throw primaryErr;
  }
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
  });
});

app.post('/api/analyze-logs', async (req, res) => {
  const body = (req.body ?? {}) as {
    rawLogs?: string;
    title?: string;
    sourceType?: 'live_upload' | 'live_paste';
    sourceLabel?: string;
    config?: Partial<AnalysisConfig>;
  };

  const rawLogs = typeof body.rawLogs === 'string' ? body.rawLogs.trim() : '';
  if (!rawLogs) {
    res.status(400).json({ error: 'Please provide log content to analyze.' });
    return;
  }

  const config: AnalysisConfig = {
    deduplicationLevel: body.config?.deduplicationLevel === 'aggressive' ? 'aggressive' : 'standard',
    anomalySensitivity: body.config?.anomalySensitivity === 'high' ? 'high' : 'balanced',
    includeRemediation: body.config?.includeRemediation !== false,
    serviceFilter: body.config?.serviceFilter,
    severityFilter: body.config?.severityFilter,
    timeRange: body.config?.timeRange,
  };

  // 1. Always run deterministic parsing, clustering, and token compression first
  const { parsedLogs, metrics } = parseRawLogs(rawLogs, {
    serviceFilter: config.serviceFilter,
    severityFilter: config.severityFilter,
    deduplicationLevel: config.deduplicationLevel,
  });

  if (parsedLogs.length === 0) {
    res.status(400).json({ error: 'No log lines could be parsed from the input.' });
    return;
  }

  try {
    const compressedContext = metrics.clusters
      .slice(0, 35)
      .map(
        (c) =>
          `[${c.severity} x${c.count}] line#${c.sampleLineNumber} services=[${c.services.join(',')}] first=${c.firstSeen} last=${c.lastSeen} :: ${c.template}`
      )
      .join('\n');

    const criticalLines = parsedLogs
      .filter((l) => l.severity === 'FATAL' || l.severity === 'ERROR' || l.severity === 'WARN')
      .slice(0, 45)
      .map((l) => `L${l.lineNumber} [${l.timestamp}] [${l.severity}] [${l.service}] ${l.message}${l.stackTrace ? ' | ' + l.stackTrace.slice(0, 2).join(' ; ') : ''}`)
      .join('\n');

    const serviceSummary = metrics.serviceStats
      .map((s) => `${s.service}: total=${s.total}, errors=${s.errors}, warns=${s.warns}, errRate=${s.errorRatePct}%, p95=${s.p95LatencyMs}ms`)
      .join('\n');

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'No Gemini API key is configured. Add one in Settings > Secrets to enable AI analysis.',
        parsedLogs,
        metrics,
      });
      return;
    }

    const prompt = `You are TRACEON, a principal Site Reliability Engineer & Distributed Systems Root-Cause Engine.
Analyze the following compressed production logs, service statistics, and critical log lines.
Respond strictly in JSON matching the provided schema. Ground every hypothesis, timeline event, causal node, and remediation in the exact services and line numbers provided.

Incident Label Hint: ${body.title || 'Uploaded Production Log Stream'}
Sensitivity Mode: ${config.anomalySensitivity}
Include Remediations: ${config.includeRemediation}

--- SERVICE STATS ---
${serviceSummary}

--- COMPRESSED LOG CLUSTERS (${metrics.compressionRatioPct}% token reduction from ${metrics.rawTokenCount} to ${metrics.compressedTokenCount} tokens) ---
${compressedContext}

--- CRITICAL & ERROR LOG LINES ---
${criticalLines || parsedLogs.slice(0, 25).map((l) => `L${l.lineNumber} [${l.timestamp}] [${l.severity}] [${l.service}] ${l.message}`).join('\n')}`;

    const response = await generateWithModelFallback(ai, {
      contents: prompt,
      systemInstruction:
        'You produce accurate, evidence-backed incident root-cause analyses strictly grounded in the supplied logs. Always return populated arrays for rootCauseHypotheses, timeline, anomalies, consequences, evidenceGraph, serviceTopology, remediations, suggestedInvestigationSteps, and suggestedCopilotQuestions. Use integers 0-100 for probability and confidence.',
      responseSchema: {
        type: Type.OBJECT,
        required: [
            'title',
            'severity',
            'status',
            'summary',
            'confidence',
            'durationLabel',
            'rootCauseHypotheses',
            'timeline',
            'anomalies',
            'consequences',
            'evidenceGraph',
            'serviceTopology',
            'remediations',
            'suggestedInvestigationSteps',
            'suggestedCopilotQuestions',
          ],
          properties: {
            title: { type: Type.STRING },
            severity: { type: Type.STRING, description: 'One of P1, P2, P3' },
            status: { type: Type.STRING, description: 'One of Active, Investigating, Mitigated, Resolved' },
            summary: { type: Type.STRING },
            confidence: { type: Type.NUMBER, description: 'Integer 0 to 100' },
            durationLabel: { type: Type.STRING },
            rootCauseHypotheses: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                required: ['title', 'probability', 'confidenceLabel', 'mechanism', 'summary', 'affectedServices', 'evidenceLineNumbers', 'evidenceSnippets'],
                properties: {
                  title: { type: Type.STRING },
                  probability: { type: Type.NUMBER, description: 'Integer 0 to 100' },
                  confidenceLabel: { type: Type.STRING, description: 'High, Medium, or Emerging' },
                  mechanism: { type: Type.STRING },
                  summary: { type: Type.STRING },
                  affectedServices: { type: Type.ARRAY, items: { type: Type.STRING } },
                  evidenceLineNumbers: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                  evidenceSnippets: { type: Type.ARRAY, items: { type: Type.STRING } },
                  contradictingNotes: { type: Type.STRING },
                },
              },
            },
            timeline: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                required: ['timestamp', 'service', 'phase', 'severity', 'title', 'detail'],
                properties: {
                  timestamp: { type: Type.STRING },
                  service: { type: Type.STRING },
                  phase: { type: Type.STRING, description: 'Precursor, Trigger, Cascade, Impact, or Recovery' },
                  severity: { type: Type.STRING, description: 'FATAL, ERROR, WARN, INFO, or DEBUG' },
                  title: { type: Type.STRING },
                  detail: { type: Type.STRING },
                  evidenceLineNumber: { type: Type.INTEGER },
                },
              },
            },
            anomalies: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                required: ['metric', 'service', 'baseline', 'observed', 'deviation', 'severity', 'description'],
                properties: {
                  metric: { type: Type.STRING },
                  service: { type: Type.STRING },
                  baseline: { type: Type.STRING },
                  observed: { type: Type.STRING },
                  deviation: { type: Type.STRING },
                  severity: { type: Type.STRING, description: 'critical or warning' },
                  description: { type: Type.STRING },
                },
              },
            },
            consequences: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                required: ['area', 'blastRadius', 'userImpact', 'slaRisk', 'affectedServices', 'estimatedErrorBudgetBurn'],
                properties: {
                  area: { type: Type.STRING },
                  blastRadius: { type: Type.STRING },
                  userImpact: { type: Type.STRING },
                  slaRisk: { type: Type.STRING },
                  affectedServices: { type: Type.ARRAY, items: { type: Type.STRING } },
                  estimatedErrorBudgetBurn: { type: Type.STRING },
                },
              },
            },
            evidenceGraph: {
              type: Type.OBJECT,
              required: ['nodes', 'edges'],
              properties: {
                nodes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    required: ['id', 'label', 'kind', 'service', 'detail', 'evidenceCount'],
                    properties: {
                      id: { type: Type.STRING },
                      label: { type: Type.STRING },
                      kind: { type: Type.STRING, description: 'trigger, mechanism, failure, cascade, or impact' },
                      service: { type: Type.STRING },
                      detail: { type: Type.STRING },
                      evidenceCount: { type: Type.INTEGER },
                    },
                  },
                },
                edges: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    required: ['id', 'source', 'target', 'label'],
                    properties: {
                      id: { type: Type.STRING },
                      source: { type: Type.STRING },
                      target: { type: Type.STRING },
                      label: { type: Type.STRING },
                    },
                  },
                },
              },
            },
            serviceTopology: {
              type: Type.OBJECT,
              required: ['nodes', 'edges'],
              properties: {
                nodes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    required: ['id', 'label', 'role', 'status', 'errorRatePct', 'p95LatencyMs', 'rps', 'dependencies'],
                    properties: {
                      id: { type: Type.STRING },
                      label: { type: Type.STRING },
                      role: { type: Type.STRING, description: 'gateway, service, database, cache, or queue' },
                      status: { type: Type.STRING, description: 'healthy, degraded, or failing' },
                      errorRatePct: { type: Type.NUMBER },
                      p95LatencyMs: { type: Type.NUMBER },
                      rps: { type: Type.NUMBER },
                      dependencies: { type: Type.ARRAY, items: { type: Type.STRING } },
                    },
                  },
                },
                edges: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    required: ['id', 'source', 'target', 'protocol', 'status', 'latencyMs'],
                    properties: {
                      id: { type: Type.STRING },
                      source: { type: Type.STRING },
                      target: { type: Type.STRING },
                      protocol: { type: Type.STRING },
                      status: { type: Type.STRING, description: 'normal, congested, or failing' },
                      latencyMs: { type: Type.NUMBER },
                    },
                  },
                },
              },
            },
            remediations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                required: ['title', 'priority', 'ownerRole', 'estimatedRecovery', 'description', 'snippetTitle', 'snippetCode', 'verificationSteps'],
                properties: {
                  title: { type: Type.STRING },
                  priority: { type: Type.STRING, description: 'Immediate, Short-Term, or Long-Term' },
                  ownerRole: { type: Type.STRING },
                  estimatedRecovery: { type: Type.STRING },
                  description: { type: Type.STRING },
                  snippetTitle: { type: Type.STRING },
                  snippetCode: { type: Type.STRING },
                  verificationSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
              },
            },
            suggestedInvestigationSteps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          suggestedCopilotQuestions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
      },
    });

    const rawJson = (response.text ?? '{}').trim();
    const aiData = JSON.parse(rawJson) as Partial<IncidentAnalysis>;

    const normalizePct = (val?: number, fallback = 85): number => {
      if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
      return val <= 1 ? Math.round(val * 100) : Math.round(Math.min(100, Math.max(0, val)));
    };
    const normalizeSev = (val?: string): 'P1' | 'P2' | 'P3' =>
      val === 'P1' || val === 'P2' || val === 'P3' ? val : metrics.severityCounts.FATAL > 0 ? 'P1' : 'P2';
    const normalizeStatus = (val?: string): 'Active' | 'Investigating' | 'Mitigated' | 'Resolved' =>
      val === 'Active' || val === 'Investigating' || val === 'Mitigated' || val === 'Resolved'
        ? val
        : 'Investigating';

    const incident: IncidentAnalysis = {
      id: `inc-live-${Date.now()}`,
      title: aiData.title || body.title || 'Live Analyzed Incident',
      severity: normalizeSev(aiData.severity),
      status: normalizeStatus(aiData.status),
      sourceType: body.sourceType === 'live_upload' ? 'live_upload' : 'live_paste',
      sourceLabel: body.sourceLabel || (body.sourceType === 'live_upload' ? 'Live Uploaded Log File' : 'Live Pasted Log Stream'),
      createdAt: new Date().toISOString(),
      durationLabel: aiData.durationLabel || `${Math.max(1, metrics.timeSeries.length * 2)}m window`,
      summary: aiData.summary || 'Analysis completed from ingested log stream.',
      confidence: normalizePct(aiData.confidence, 88),
      aiStatus: 'verified',
      rawLogs,
      parsedLogs,
      metrics,
      rootCauseHypotheses: (aiData.rootCauseHypotheses ?? []).map((h, idx) => ({
        ...h,
        id: `rc-live-${idx + 1}`,
        probability: normalizePct(h.probability, 80),
        confidenceLabel: h.confidenceLabel === 'High' || h.confidenceLabel === 'Medium' ? h.confidenceLabel : 'Emerging',
      })),
      timeline: (aiData.timeline ?? []).map((t, idx) => ({
        ...t,
        id: `tl-live-${idx + 1}`,
      })),
      anomalies: (aiData.anomalies ?? []).map((a, idx) => ({
        ...a,
        id: `anom-live-${idx + 1}`,
        severity: a.severity === 'critical' ? 'critical' : 'warning',
      })),
      consequences: (aiData.consequences ?? []).map((c, idx) => ({
        ...c,
        id: `cons-live-${idx + 1}`,
      })),
      evidenceGraph: aiData.evidenceGraph?.nodes?.length
        ? aiData.evidenceGraph
        : {
            nodes: metrics.serviceStats.slice(0, 4).map((s, idx) => ({
              id: `gn-${idx + 1}`,
              label: s.service,
              kind: idx === 0 ? 'trigger' : idx === metrics.serviceStats.length - 1 ? 'impact' : 'cascade',
              service: s.service,
              detail: `${s.errors} errors across ${s.total} logs`,
              evidenceCount: s.errors || s.total,
            })),
            edges: metrics.serviceStats.slice(0, 3).map((_s, idx) => ({
              id: `ge-${idx + 1}`,
              source: `gn-${idx + 1}`,
              target: `gn-${idx + 2}`,
              label: 'propagates',
            })),
          },
      serviceTopology: aiData.serviceTopology?.nodes?.length
        ? aiData.serviceTopology
        : {
            nodes: metrics.serviceStats.map((s) => ({
              id: s.service,
              label: s.service,
              role: 'service',
              status: s.errors > 2 ? 'failing' : s.errors > 0 || s.warns > 0 ? 'degraded' : 'healthy',
              errorRatePct: s.errorRatePct,
              p95LatencyMs: s.p95LatencyMs || 45,
              rps: s.total * 12,
              dependencies: [],
            })),
            edges: [],
          },
      remediations: (aiData.remediations ?? []).map((r, idx) => ({
        ...r,
        id: `rem-live-${idx + 1}`,
        priority: r.priority === 'Immediate' || r.priority === 'Short-Term' ? r.priority : 'Long-Term',
      })),
      suggestedInvestigationSteps: aiData.suggestedInvestigationSteps ?? [],
      suggestedCopilotQuestions: aiData.suggestedCopilotQuestions ?? [
        'What is the highest-confidence root cause in these logs?',
        'Generate a postmortem summary from this log stream.',
      ],
    };

    res.json({ incident });
  } catch (err) {
    const friendly = formatGeminiError(err, 'analyze');
    res.status(friendly.statusCode).json({
      error: friendly.message,
      parsedLogs,
      metrics,
    });
  }
});

app.post('/api/copilot', async (req, res) => {
  try {
    const body = req.body as {
      incident?: Partial<IncidentAnalysis>;
      messages?: CopilotMessage[];
      question?: string;
      mode?: 'chat' | 'postmortem' | 'runbook';
    };

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'No Gemini API key is configured. Add one in Settings > Secrets to use AI Copilot.',
      });
      return;
    }

    const inc = body.incident;
    if (!inc || !body.question) {
      res.status(400).json({ error: 'Incident context and question are required.' });
      return;
    }

    const mode = body.mode ?? 'chat';
    const evidenceLines = (inc.parsedLogs ?? [])
      .filter((l) => l.severity === 'FATAL' || l.severity === 'ERROR' || l.severity === 'WARN')
      .slice(0, 25)
      .map((l) => `L${l.lineNumber} [${l.timestamp}] [${l.severity}] [${l.service}] ${l.message}`)
      .join('\n');

    const systemContext = `You are TRACEON Copilot, an expert SRE & Distributed Systems Incident Investigator.
You are analyzing this specific incident:
- Title: ${inc.title}
- Severity: ${inc.severity} | Status: ${inc.status} | Source: ${inc.sourceLabel}
- Summary: ${inc.summary}
- Root-Cause Hypotheses: ${JSON.stringify(inc.rootCauseHypotheses ?? [])}
- Timeline Events: ${JSON.stringify((inc.timeline ?? []).slice(0, 8))}
- Consequences: ${JSON.stringify(inc.consequences ?? [])}
- Key Log Lines:
${evidenceLines}

Mode: ${mode}.
If mode is 'postmortem', write a clear incident report (Impact, Root Cause, Timeline, Detection, Fixes).
If mode is 'runbook', provide step-by-step fix and check commands plus rollback steps.
Always cite specific log line numbers (e.g., L5, L11) and service names from the incident.`;

    const historyText = (body.messages ?? [])
      .slice(-6)
      .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
      .join('\n\n');

    const response = await generateWithModelFallback(ai, {
      contents: `${historyText ? `Previous conversation:\n${historyText}\n\n` : ''}USER QUESTION: ${body.question}`,
      systemInstruction: systemContext,
      responseSchema: {
        type: Type.OBJECT,
        required: ['answerMarkdown', 'citations', 'followUpQuestions'],
        properties: {
          answerMarkdown: {
            type: Type.STRING,
            description: 'Clear, technical markdown response grounded in the active incident evidence.',
          },
          citations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              required: ['service', 'snippet'],
              properties: {
                lineNumber: { type: Type.INTEGER },
                service: { type: Type.STRING },
                snippet: { type: Type.STRING },
              },
            },
          },
          followUpQuestions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      answerMarkdown?: string;
      citations?: Array<{ lineNumber?: number; service: string; snippet: string }>;
      followUpQuestions?: string[];
    };

    res.json({
      answer: parsed.answerMarkdown || 'No response generated.',
      citations: parsed.citations || [],
      followUpQuestions: parsed.followUpQuestions || [],
    });
  } catch (err) {
    const friendly = formatGeminiError(err, 'copilot');
    res.status(friendly.statusCode).json({ error: friendly.message });
  }
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`TRACEON server listening on http://localhost:${port}`);
  });
}

startServer();
