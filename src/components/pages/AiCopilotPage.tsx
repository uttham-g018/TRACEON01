import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Copy,
  Check,
  FileText,
  Loader2,
  MessageSquareCode,
  Send,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type { CopilotMessage, IncidentAnalysis } from '../../types/incident.ts';

interface AiCopilotPageProps {
  incident: IncidentAnalysis;
  initialPrompt?: string | null;
  onConsumeInitialPrompt?: () => void;
}

function sanitizeCopilotError(raw?: string | null): string {
  if (!raw) return 'AI Copilot could not reply right now. Please try again.';
  const trimmed = raw.trim();
  if (trimmed.startsWith('{') || /RESOURCE_EXHAUSTED|quota exceeded|"code":429/i.test(trimmed)) {
    return 'Daily free AI limit reached. Wait a few minutes before trying again, or add a billing-enabled key in Settings > Secrets.';
  }
  if (/API_KEY_INVALID|PERMISSION_DENIED/i.test(trimmed)) {
    return 'Check your Gemini API key in Settings > Secrets.';
  }
  return trimmed.length > 220 ? `${trimmed.slice(0, 220)}...` : trimmed;
}

export const AiCopilotPage: React.FC<AiCopilotPageProps> = ({
  incident,
  initialPrompt,
  onConsumeInitialPrompt,
}) => {
  const [mode, setMode] = useState<'chat' | 'postmortem' | 'runbook'>('chat');
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [messagesByIncident, setMessagesByIncident] = useState<Record<string, CopilotMessage[]>>({});

  const endRef = useRef<HTMLDivElement | null>(null);
  const messages = messagesByIncident[incident.id] ?? [];

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      void sendQuestion(initialPrompt, 'chat');
      onConsumeInitialPrompt?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isLoading]);

  const sendQuestion = async (questionText: string, reqMode: 'chat' | 'postmortem' | 'runbook' = mode) => {
    const q = questionText.trim();
    if (!q || isLoading) return;

    const userMsg: CopilotMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content: q,
      timestamp: new Date().toLocaleTimeString(),
      mode: reqMode,
    };

    const nextHistory = [...messages, userMsg];
    setMessagesByIncident((prev) => ({ ...prev, [incident.id]: nextHistory }));
    setInput('');
    setIsLoading(true);
    setErrorMsg(null);

    try {
      const response = await fetch('/api/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          incident,
          messages: nextHistory,
          question: q,
          mode: reqMode,
        }),
      });

      const payload = (await response.json()) as {
        answer?: string;
        citations?: CopilotMessage['citations'];
        followUpQuestions?: string[];
        error?: string;
      };

      if (!response.ok) {
        setErrorMsg(sanitizeCopilotError(payload.error));
        return;
      }

      const assistantMsg: CopilotMessage = {
        id: `msg-a-${Date.now()}`,
        role: 'assistant',
        content: payload.answer || 'No response generated.',
        timestamp: new Date().toLocaleTimeString(),
        citations: payload.citations ?? [],
        followUpQuestions: payload.followUpQuestions ?? [],
        mode: reqMode,
      };

      setMessagesByIncident((prev) => ({
        ...prev,
        [incident.id]: [...nextHistory, assistantMsg],
      }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error calling AI Copilot.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = (id: string, text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="h-[calc(100vh-8.5rem)] min-h-[560px] flex flex-col gap-4">
      {/* Header & Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[var(--line)]">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-[#9ca3af]">
            <span className="font-semibold text-blue-600 dark:text-[#fd9c36]">AI Copilot</span>
            <span aria-hidden="true">·</span>
            <span>{incident.title}</span>
          </div>
          <h1 className="mt-1 font-display text-xl lg:text-2xl font-bold text-slate-950 dark:text-[#f4f1eb]">
            Ask AI About These Logs
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg border border-[var(--line)] bg-[var(--surface-subtle)]">
            <button
              type="button"
              onClick={() => setMode('chat')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                mode === 'chat'
                  ? 'bg-[var(--surface-card)] text-slate-950 dark:text-[#fd9c36] border border-[var(--line)]'
                  : 'text-slate-600 dark:text-[#9ca3af]'
              }`}
            >
              <MessageSquareCode className="w-3.5 h-3.5" />
              <span>Chat</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('postmortem');
                void sendQuestion(
                  'Write a clear, structured incident report with root cause, timeline, user impact, and next steps.',
                  'postmortem'
                );
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                mode === 'postmortem'
                  ? 'bg-[var(--surface-card)] text-slate-950 dark:text-[#fd9c36] border border-[var(--line)]'
                  : 'text-slate-600 dark:text-[#9ca3af]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Write Report</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('runbook');
                void sendQuestion(
                  'Give me step-by-step fix and check commands for the main root cause in this incident.',
                  'runbook'
                );
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                mode === 'runbook'
                  ? 'bg-[var(--surface-card)] text-slate-950 dark:text-[#fd9c36] border border-[var(--line)]'
                  : 'text-slate-600 dark:text-[#9ca3af]'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Fix Steps</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Chat Container */}
      <div className="flex-1 min-h-0 rounded-xl border border-[var(--line)] bg-[var(--surface-card)] flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {messages.length === 0 ? (
            <div className="max-w-2xl mx-auto py-8 text-center space-y-6">
              <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-[#fd9c36]/10 text-blue-600 dark:text-[#fd9c36] flex items-center justify-center mx-auto">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-slate-950 dark:text-[#f4f1eb]">
                  Ask anything about these {incident.metrics.totalLines} log lines
                </h2>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-[#9ca3af]">
                  Answers cite exact line numbers and services from this incident.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
                {incident.suggestedCopilotQuestions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendQuestion(q, 'chat')}
                    className="rounded-xl border border-[var(--line)] hover:border-blue-400 dark:hover:border-[#fd9c36] p-3.5 text-xs text-slate-700 dark:text-[#d6d3cd] transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-3xl rounded-xl p-4 text-xs sm:text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-blue-600 text-white dark:bg-[#fd9c36] dark:text-[#08090c] font-semibold'
                      : 'border border-[var(--line)] bg-[var(--surface-subtle)] text-slate-800 dark:text-[#f4f1eb] w-full'
                  }`}
                >
                  <div className="flex items-center justify-between gap-4 mb-1.5 text-[11px] opacity-75">
                    <span className="font-semibold">
                      {msg.role === 'user' ? 'You' : 'TRACEON Copilot'} · {msg.timestamp}
                    </span>
                    {msg.role === 'assistant' && (
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.id, msg.content)}
                        className="inline-flex items-center gap-1 hover:opacity-100 cursor-pointer"
                      >
                        {copiedId === msg.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                      </button>
                    )}
                  </div>

                  <div className="whitespace-pre-wrap">{msg.content}</div>

                  {msg.citations && msg.citations.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-600 dark:text-cyan-400">
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Evidence Citations</span>
                      </div>
                      {msg.citations.map((cit, i) => (
                        <div
                          key={i}
                          className="rounded-lg bg-white dark:bg-[#0b1120] border border-slate-200 dark:border-slate-800 px-3 py-2 font-mono text-[11px] text-slate-700 dark:text-slate-300"
                        >
                          <span className="font-semibold text-blue-600 dark:text-cyan-400">
                            {cit.lineNumber ? `L${cit.lineNumber}` : 'LOG'} [{cit.service}]
                          </span>{' '}
                          {cit.snippet}
                        </div>
                      ))}
                    </div>
                  )}

                  {msg.followUpQuestions && msg.followUpQuestions.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {msg.followUpQuestions.map((fq) => (
                        <button
                          key={fq}
                          type="button"
                          onClick={() => void sendQuestion(fq, 'chat')}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0b1120] px-2.5 py-1 text-[11px] text-slate-700 dark:text-slate-300 hover:border-blue-500 dark:hover:border-cyan-400 cursor-pointer"
                        >
                          {fq}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {isLoading && (
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin text-blue-600 dark:text-cyan-400" />
              <span>Synthesizing evidence-linked response...</span>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-amber-300 dark:border-[#fd9c36]/40 bg-amber-50 dark:bg-[#fd9c36]/10 p-3.5 text-xs text-amber-900 dark:text-[#f4f1eb] flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-[#fd9c36]" />
                <div>{errorMsg}</div>
              </div>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                aria-label="Dismiss message"
                className="text-xs opacity-60 hover:opacity-100 px-1 cursor-pointer"
              >
                ×
              </button>
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion(input, mode);
          }}
          className="p-3.5 border-t border-[var(--line)] bg-[var(--surface-subtle)] flex items-center gap-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about root cause, affected services, remediation steps, or postmortem details..."
            className="flex-1 rounded-xl border border-[var(--line)] bg-[var(--surface-card)] px-4 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-[#f4f1eb] placeholder:text-slate-400 focus:outline-none focus:border-blue-500 dark:focus:border-[#fd9c36]"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 dark:bg-[#fd9c36] dark:hover:bg-[#ffae57] px-4 py-2.5 text-xs font-bold text-white dark:text-[#08090c] transition-colors cursor-pointer shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
};
